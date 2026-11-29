/**
 * Time-sliced, cancellable full-text search across searchable docs.
 *
 * ## Algorithm (host-DevTools-equivalent)
 *
 * The query compiles to a single native `RegExp` (with the `g` flag so
 * `exec` walks the string; `i` when case-insensitive). For each section
 * of each doc we call `regex.exec(text)` in a tight loop — V8's
 * compiled Boyer-Moore/SIMD string search. Line numbers and surrounding
 * line text are computed inline per match; we never materialise a
 * lines array (`text.split('\n')` would be the bottleneck it used to be)
 * and never slice the full line (minified bundles are one megabyte-scale
 * line — slicing it per match used to allocate gigabytes).
 *
 * `lineText` is a bounded window around the match position:
 * `[max(lineStart, pos - ctxBefore) .. +LINE_TEXT_CAP]`. On normal
 * multi-line files this collapses to the natural line. On minified
 * bundles the match stays visible with surrounding context.
 *
 * ## Two scans
 *
 * {@link runSearch} finds every match of every doc — a results panel
 * that lists the matches themselves. {@link runFirstHitSearch} stops at
 * a doc's first match — a list of the docs, where a doc either matches
 * or does not and one line shows why; it never counts past that match,
 * so a query most docs answer costs what a rare one does.
 *
 * ## Execution model (why it doesn't freeze the UI)
 *
 * In production this module runs inside a dedicated Web Worker over
 * the worker's synced doc cache — the docs are flat strings, projected
 * on the UI thread. That alone guarantees the UI thread is never
 * blocked by search work.
 *
 * Even inside the worker we time-slice: the scan checks elapsed time
 * and yields (`scheduler.yield()` if available, `MessageChannel`
 * fallback) when `BUDGET_MS` is exceeded, so a newer search can
 * preempt a running one.
 *
 * Progress reports `current` + `currentSection` +
 * `sectionScanned/sectionTotal` so the UI can render
 * `Searching #42 (Response) 45%` ticking up, not a frozen label.
 *
 * This module is isomorphic: it imports nothing worker-specific and
 * runs identically on the UI thread (used by the inline-transport
 * fallback in non-browser test environments — see `search-transport`).
 */

import type { SearchDocCore, SearchFirstHit, SearchGroupOf, SearchMatch } from './search-doc';
import type { TextMatchConfig } from './text-match-config';

export interface SearchProgress {
  done: number;
  total: number;
  elapsedMs: number;
  /** Label of the doc the scanner is currently inside, or null between docs. */
  current?: string | null;
  /** Section of the current doc being scanned (e.g. "Response"). */
  currentSection?: string | null;
  /** Byte-level progress within the current section. */
  sectionScanned?: number | null;
  sectionTotal?: number | null;
  /** True when a streaming cap clipped rows — more matches exist than
   *  were streamed to the UI. */
  truncated?: boolean;
  /** Final only: true hit count across the whole scanned corpus,
   *  including matches beyond the streaming caps. */
  totalMatchCount?: number;
  /** Final only: number of documents with at least one hit. */
  matchedFileCount?: number;
  /** Final only: matches actually streamed as result rows. */
  streamedMatchCount?: number;
}

/** Max synchronous work between yields. */
const BUDGET_MS = 8;
/** Min interval between progress reports. Without this, per-doc and
 *  per-section boundary reports flood the main thread — a 2000-doc
 *  capture posts tens of thousands of messages in a scan that itself
 *  takes milliseconds, and the receiving side pays a render per
 *  message (30 s of backlog drain observed on Firefox). */
const PROGRESS_INTERVAL_MS = 25;
/** Hard cap on matches per doc — prevents 1 doc from owning the whole scan. */
const MAX_MATCHES_PER_ENTRY = 500;
/** Global cap across the whole run — a pathological query ("e" over a
 *  huge capture) stops streaming here and reports `truncated`. */
const MAX_TOTAL_MATCHES = 10_000;
/** Display-cap for match line text — avoids shipping a full megabyte line to the UI. */
const LINE_TEXT_CAP = 400;
/** Context window before the match inside `lineText`. */
const LINE_CTX_BEFORE = Math.floor(LINE_TEXT_CAP / 4);
/** A first hit's text is one line of a list: this much of the line at most … */
const FIRST_HIT_TEXT_CAP = 160;
/** … the match at most this far in. */
const FIRST_HIT_CTX_BEFORE = 24;

const REGEX_ESCAPE = /[.*+?^${}()|[\]\\]/g;

/**
 * Compile the user's query into a native RegExp with the `g` flag set
 * (mandatory — `exec` otherwise loops forever on the first match).
 * Returns `null` for invalid regex or empty query.
 */
export function compileMatcher(query: string, config: TextMatchConfig): RegExp | null {
  const trimmed = query.trim();
  if (!trimmed) return null;
  const flags = config.matchCase ? 'g' : 'gi';
  let pattern: string;
  if (config.regexMode) {
    pattern = trimmed;
  } else {
    const escaped = trimmed.replace(REGEX_ESCAPE, '\\$&');
    pattern = config.wholeWord ? `\\b${escaped}\\b` : escaped;
  }
  try {
    return new RegExp(pattern, flags);
  } catch {
    return null;
  }
}

/** Back-compat helper retained for tests. Runtime scanner does not use it. */
export function lineMatches(line: string, query: string, config: TextMatchConfig): boolean {
  const matcher = compileMatcher(query, config);
  if (!matcher) return false;
  matcher.lastIndex = 0;
  return matcher.test(line);
}

/** Yield to the event loop. Uses `scheduler.yield` when available. */
export function yieldToEventLoop(): Promise<void> {
  const s = (globalThis as unknown as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  if (s?.yield) return s.yield();
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      channel.port2.close();
      resolve();
    };
    channel.port2.postMessage(null);
  });
}

type SectionTickCallback = (scanned: number, total: number) => void;

interface SectionScan {
  matches: SearchMatch[];
  /** True hit count for the section — keeps counting past `cap`. */
  totalCount: number;
}

async function scanSectionAsync(
  text: string,
  section: string,
  matcher: RegExp,
  cap: number,
  signal: AbortSignal,
  onTick: SectionTickCallback,
): Promise<SectionScan> {
  const out: SearchMatch[] = [];
  let totalCount = 0;
  const textLen = text.length;
  if (textLen === 0) return { matches: out, totalCount };

  let line = 1;
  let lineStart = 0;
  let nextNewline = text.indexOf('\n');

  matcher.lastIndex = 0;
  let chunkStart = performance.now();

  onTick(0, textLen);

  while (true) {
    const m = matcher.exec(text);
    if (m === null) break;
    totalCount++;

    // Rows materialise only up to `cap`; past it the loop keeps
    // running in count-only mode (no line walking, no allocation) so
    // reported totals stay honest.
    if (out.length < cap) {
      const pos = m.index;
      while (nextNewline !== -1 && nextNewline < pos) {
        line++;
        lineStart = nextNewline + 1;
        nextNewline = text.indexOf('\n', lineStart);
      }
      const lineEnd = nextNewline === -1 ? textLen : nextNewline;

      const displayStart = Math.max(lineStart, pos - LINE_CTX_BEFORE);
      const displayEnd = Math.min(lineEnd, displayStart + LINE_TEXT_CAP);
      out.push({
        lineNumber: line,
        column: pos - lineStart + 1,
        lineText: text.slice(displayStart, displayEnd),
        section,
        sectionIndex: out.length,
      });
    }

    if (m.index === matcher.lastIndex) matcher.lastIndex++;

    if (performance.now() - chunkStart > BUDGET_MS) {
      onTick(matcher.lastIndex, textLen);
      await yieldToEventLoop();
      if (signal.aborted) return { matches: out, totalCount };
      chunkStart = performance.now();
    }
  }

  onTick(textLen, textLen);
  return { matches: out, totalCount };
}

interface DocScan<D extends SearchDocCore> {
  /** Streamable group — `null` when no rows materialised (no hits, or
   *  the global cap left this doc count-only). */
  group: SearchGroupOf<D> | null;
  /** True hit count for the doc, caps notwithstanding. */
  totalCount: number;
}

/** A doc's matches under everything the doc carries but its text. */
function groupOf<D extends SearchDocCore>(doc: D, matches: SearchMatch[], totalMatches: number): SearchGroupOf<D> {
  const { sections: _sections, ...subject } = doc;
  return { ...subject, matches, totalMatches };
}

async function scanDocAsync<D extends SearchDocCore>(
  doc: D,
  matcher: RegExp,
  cap: number,
  signal: AbortSignal,
  onSection: (section: string, scanned: number, total: number) => void,
): Promise<DocScan<D>> {
  const allMatches: SearchMatch[] = [];
  let totalCount = 0;

  for (const { text, name } of doc.sections) {
    if (signal.aborted) return { group: null, totalCount };
    if (!text) continue;

    const remaining = Math.max(0, cap - allMatches.length);
    const scan = await scanSectionAsync(text, name, matcher, remaining, signal, (scanned, total) => {
      onSection(name, scanned, total);
    });
    for (const m of scan.matches) allMatches.push(m);
    totalCount += scan.totalCount;
  }

  if (allMatches.length === 0) return { group: null, totalCount };
  return { group: groupOf(doc, allMatches, totalCount), totalCount };
}

/**
 * Sync single-doc scan — kept as a public export for tests. The live
 * path goes through `runSearch` which uses the async scanner.
 */
export function scanDoc<D extends SearchDocCore>(
  doc: D,
  query: string,
  config: TextMatchConfig,
): SearchGroupOf<D> | null {
  const matcher = compileMatcher(query, config);
  if (!matcher) return null;
  const allMatches: SearchMatch[] = [];
  let totalCount = 0;

  for (const { text, name } of doc.sections) {
    if (!text) continue;

    const textLen = text.length;
    let line = 1;
    let lineStart = 0;
    let nextNewline = text.indexOf('\n');
    let sectionIndex = 0;
    matcher.lastIndex = 0;

    let m: RegExpExecArray | null = matcher.exec(text);
    while (m !== null) {
      totalCount++;
      if (allMatches.length < MAX_MATCHES_PER_ENTRY) {
        const pos = m.index;
        while (nextNewline !== -1 && nextNewline < pos) {
          line++;
          lineStart = nextNewline + 1;
          nextNewline = text.indexOf('\n', lineStart);
        }
        const lineEnd = nextNewline === -1 ? textLen : nextNewline;
        const displayStart = Math.max(lineStart, pos - LINE_CTX_BEFORE);
        const displayEnd = Math.min(lineEnd, displayStart + LINE_TEXT_CAP);
        allMatches.push({
          lineNumber: line,
          column: pos - lineStart + 1,
          lineText: text.slice(displayStart, displayEnd),
          section: name,
          sectionIndex: sectionIndex++,
        });
      }
      if (m.index === matcher.lastIndex) matcher.lastIndex++;
      m = matcher.exec(text);
    }
  }

  if (allMatches.length === 0) return null;
  return groupOf(doc, allMatches, totalCount);
}

export interface SearchCallbacks<D extends SearchDocCore> {
  onGroup: (group: SearchGroupOf<D>) => void;
  onProgress: (progress: SearchProgress) => void;
  onDone: (progress: SearchProgress) => void;
}

export interface RunSearchOptions<D extends SearchDocCore> {
  /** Progress-report throttle interval. Overridable so tests can
   *  observe every report on machines that scan faster than the
   *  production interval. */
  progressIntervalMs?: number;
  /** What a progress report calls the doc being scanned; its id when not given. */
  label?: (doc: D) => string;
}

/**
 * Run a search across `docs`. Results stream via `onGroup`; progress
 * reports are throttled to one per `PROGRESS_INTERVAL_MS` (the very
 * first and the final report always fire); `onDone` fires once
 * the scan completes. If `signal.aborted`, the scan stops promptly and
 * no terminal callback fires. The run stops early — `truncated` set on
 * the final progress — once `MAX_TOTAL_MATCHES` have streamed.
 */
export async function runSearch<D extends SearchDocCore>(
  docs: readonly D[],
  query: string,
  config: TextMatchConfig,
  signal: AbortSignal,
  callbacks: SearchCallbacks<D>,
  options?: RunSearchOptions<D>,
): Promise<void> {
  const start = performance.now();
  const total = docs.length;
  const matcher = compileMatcher(query, config);

  if (!matcher) {
    callbacks.onDone({ done: 0, total, elapsedMs: 0 });
    return;
  }

  let done = 0;
  let streamedMatches = 0;
  let totalMatchCount = 0;
  let matchedFileCount = 0;
  let current: string | null = null;
  let currentSection: string | null = null;
  let sectionScanned: number | null = null;
  let sectionTotal: number | null = null;

  const progressIntervalMs = options?.progressIntervalMs ?? PROGRESS_INTERVAL_MS;
  let lastReportAt = Number.NEGATIVE_INFINITY;
  const reportProgress = (force = false) => {
    const now = performance.now();
    if (!force && now - lastReportAt < progressIntervalMs) return;
    lastReportAt = now;
    callbacks.onProgress({
      done,
      total,
      elapsedMs: now - start,
      current,
      currentSection,
      sectionScanned,
      sectionTotal,
    });
  };

  for (const doc of docs) {
    if (signal.aborted) return;

    current = options?.label ? options.label(doc) : doc.docId;
    currentSection = null;
    sectionScanned = null;
    sectionTotal = null;
    reportProgress();

    // Once the global cap is reached the remaining docs still scan in
    // count-only mode (cap 0) so `totalMatchCount`/`matchedFileCount`
    // describe the whole corpus, the way the host's search does.
    const remaining = Math.max(0, Math.min(MAX_MATCHES_PER_ENTRY, MAX_TOTAL_MATCHES - streamedMatches));
    const scan = await scanDocAsync(doc, matcher, remaining, signal, (section, scanned, total) => {
      currentSection = section;
      sectionScanned = scanned;
      sectionTotal = total;
      reportProgress();
    });
    if (signal.aborted) return;
    if (scan.totalCount > 0) {
      totalMatchCount += scan.totalCount;
      matchedFileCount++;
    }
    if (scan.group) {
      streamedMatches += scan.group.matches.length;
      callbacks.onGroup(scan.group);
    }
    done++;

    current = null;
    currentSection = null;
    sectionScanned = null;
    sectionTotal = null;
    reportProgress();
  }

  reportProgress(true);
  callbacks.onDone({
    done,
    total,
    elapsedMs: performance.now() - start,
    totalMatchCount,
    matchedFileCount,
    streamedMatchCount: streamedMatches,
    ...(totalMatchCount > streamedMatches ? { truncated: true } : {}),
  });
}

/** Where `doc` first says the query, section by section; null when it never does. */
function firstHitOf(doc: SearchDocCore, matcher: RegExp): SearchFirstHit | null {
  for (const { name, text } of doc.sections) {
    if (!text) continue;
    matcher.lastIndex = 0;
    const m = matcher.exec(text);
    if (m === null) continue;
    const pos = m.index;
    const lineStart = pos === 0 ? 0 : text.lastIndexOf('\n', pos - 1) + 1;
    const newline = text.indexOf('\n', pos);
    const lineEnd = newline === -1 ? text.length : newline;
    const from = Math.max(lineStart, pos - FIRST_HIT_CTX_BEFORE);
    return {
      docId: doc.docId,
      section: name,
      text: text.slice(from, Math.min(lineEnd, from + FIRST_HIT_TEXT_CAP)),
      at: pos - from,
      length: m[0].length,
      cut: from > lineStart,
    };
  }
  return null;
}

export interface FirstHitCallbacks {
  /** The hits one slice of the scan found, in scan order. */
  onHits: (hits: SearchFirstHit[]) => void;
  onDone: (progress: SearchProgress) => void;
}

/**
 * Find the docs that say the query, each with the first place it does.
 * Hits stream via `onHits` a time slice at a time, in the order of
 * `docs`; `onDone` fires once, with `matchedFileCount`. The scan yields
 * between docs, so an abort — or a newer search — takes effect within
 * a slice even when nothing matches. An aborted run fires no terminal
 * callback.
 */
export async function runFirstHitSearch(
  docs: readonly SearchDocCore[],
  query: string,
  config: TextMatchConfig,
  signal: AbortSignal,
  callbacks: FirstHitCallbacks,
): Promise<void> {
  const start = performance.now();
  const total = docs.length;
  const matcher = compileMatcher(query, config);

  if (!matcher) {
    callbacks.onDone({ done: 0, total, elapsedMs: 0 });
    return;
  }

  let done = 0;
  let matchedFileCount = 0;
  let slice: SearchFirstHit[] = [];
  let sliceStart = performance.now();

  for (const doc of docs) {
    const hit = firstHitOf(doc, matcher);
    if (hit !== null) {
      slice.push(hit);
      matchedFileCount++;
    }
    done++;

    if (performance.now() - sliceStart > BUDGET_MS) {
      if (slice.length > 0) {
        callbacks.onHits(slice);
        slice = [];
      }
      await yieldToEventLoop();
      if (signal.aborted) return;
      sliceStart = performance.now();
    }
  }

  if (slice.length > 0) callbacks.onHits(slice);
  callbacks.onDone({ done, total, elapsedMs: performance.now() - start, matchedFileCount });
}
