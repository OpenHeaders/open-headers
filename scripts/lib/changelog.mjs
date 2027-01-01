/**
 * Shared helpers for the canonical changelog tree (the changelog plan §2).
 * The frontmatter parser covers exactly the subset the plan prescribes —
 * scalar `key: value`, one-level string lists, inline maps as raw
 * strings — anything fancier is an error by design; the machine layer
 * stays this simple on purpose.
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const STREAMS = ['desktop', 'extension', 'cli', 'daemon', 'web'];

/**
 * The languages an entry's highlights are said in beside English, by
 * the catalogs' own names: `<year>/highlights/<version>.json` holds one
 * list of lines for each, a line a highlight, in the entry's order.
 */
export const HIGHLIGHT_LOCALES = ['de', 'es', 'fr', 'ja', 'ko', 'ro', 'ru', 'zh-CN'];

/**
 * Parse an entry's frontmatter. Returns `{ fields, body, errors }`;
 * on a structural error `fields` is null and `errors` names the first
 * violation (matching the lint's abort-on-first behavior).
 */
export function parseFrontmatter(text) {
  if (!text.startsWith('---\n')) return { fields: null, body: '', errors: ['missing frontmatter opening ---'] };
  const end = text.indexOf('\n---', 4);
  if (end < 0) return { fields: null, body: '', errors: ['missing frontmatter closing ---'] };
  const fields = {};
  let listKey = null;
  for (const line of text.slice(4, end).split('\n')) {
    if (line.trim() === '') continue;
    const listItem = line.match(/^\s+- (.*)$/);
    if (listItem) {
      if (!listKey) return { fields: null, body: '', errors: [`list item outside a list: ${line.trim()}`] };
      fields[listKey].push(listItem[1].trim());
      continue;
    }
    const pair = line.match(/^([A-Za-z][A-Za-z0-9_]*):\s*(.*)$/);
    if (!pair) return { fields: null, body: '', errors: [`unparseable frontmatter line: ${line.trim()}`] };
    const [, key, value] = pair;
    if (value === '') {
      listKey = key;
      fields[key] = [];
    } else {
      listKey = null;
      fields[key] = value;
    }
  }
  return { fields, body: text.slice(end + 4).replace(/^-*\n?/, ''), errors: [] };
}

/** `{ server: 2026.7.27 }` → object; null when the value is not an inline map. */
export function parseInlineMap(value) {
  const match = /^\{\s*(.*?)\s*\}$/.exec(value);
  if (!match) return null;
  const map = {};
  if (match[1] === '') return map;
  for (const part of match[1].split(',')) {
    const kv = part.split(':');
    if (kv.length !== 2) return null;
    map[kv[0].trim()] = kv[1].trim();
  }
  return map;
}

/**
 * What keeps a translations file from standing for an entry's
 * highlights; empty when every language says each of them.
 */
export function highlightFaults(highlights, translations) {
  if (translations === null || typeof translations !== 'object' || Array.isArray(translations)) {
    return ['not a map of language to lines'];
  }
  const faults = [];
  const strangers = Object.keys(translations).filter((locale) => !HIGHLIGHT_LOCALES.includes(locale));
  if (strangers.length > 0) faults.push(`names no language of the app: ${strangers.join(', ')}`);
  for (const locale of HIGHLIGHT_LOCALES) {
    const lines = translations[locale];
    if (lines === undefined) {
      faults.push(`${locale} is missing`);
    } else if (!Array.isArray(lines) || lines.some((line) => typeof line !== 'string' || line.trim() === '')) {
      faults.push(`${locale} is not a list of lines`);
    } else if (lines.length !== highlights.length) {
      faults.push(`${locale} has ${lines.length} lines for ${highlights.length} highlights`);
    }
  }
  return faults;
}

/**
 * An entry's highlights in every language, as `{ lines }`: the entry's
 * own under `en`, the translations beside it under their names. Or
 * `{ reason }`, why there are none a store could be sent.
 */
export function readHighlights(changelogDir, stream, version) {
  const yearDir = path.join(changelogDir, stream, version.split('.')[0]);
  const entryFile = path.join(yearDir, `${version}.md`);
  if (!existsSync(entryFile)) return { reason: `${stream} has no changelog entry for ${version}` };
  const highlights = parseFrontmatter(readFileSync(entryFile, 'utf8')).fields?.highlights;
  if (!Array.isArray(highlights) || highlights.length === 0) {
    return { reason: `the ${stream} entry for ${version} has no highlights` };
  }
  const name = `changelog/${stream}/${version.split('.')[0]}/highlights/${version}.json`;
  const file = path.join(yearDir, 'highlights', `${version}.json`);
  if (!existsSync(file)) return { reason: `${name} is missing: the highlights in the other languages` };
  let translations;
  try {
    translations = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return { reason: `${name} is not JSON` };
  }
  const faults = highlightFaults(highlights, translations);
  if (faults.length > 0) return { reason: `${name}: ${faults.join('; ')}` };
  return { lines: { en: highlights, ...translations } };
}

/** Numeric segment-wise compare for base CalVer strings (no prerelease suffix). */
export function compareCalVer(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}
