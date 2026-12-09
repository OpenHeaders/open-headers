/**
 * Unified text-body renderer. Used by both `ResponseBodyView` (for its
 * text branch) and `PayloadView` (for the request body). One owner
 * for the entire text-rendering pipeline:
 *
 *   - `useSniffedContent` tracks declared-vs-overridden mime
 *   - `readingKindOf` says what the text is laid out as, and with it the
 *     grammar Monaco highlights
 *   - `useBodyForReading` lays it out through the shared formatter
 *   - `CodeViewer` (Monaco) handles syntax highlighting, theme, + search
 *   - `TextBodyToolbar` shows pretty-print + sniffer + cursor info
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { type BodyReadingKind, READING_GRAMMAR, readingKindOf } from '@openheaders/ui/shared/mime';
import { useWholeBufferDecode } from '@openheaders/ui/workbench/components/value-editors/useWholeBufferDecode';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useBodyForReading } from '../../data/use-body-for-reading';
import { useSniffedContent } from '../../data/use-sniffed-content';
import Skeleton from './Skeleton';
import TextBodyToolbar from './TextBodyToolbar';

// Lazy-loaded so Monaco (~4 MB) stays out of the panel's initial chunk
// graph. The panel's first paint is the request list; Monaco only
// matters when the user opens a text body, so it loads on demand.
const CodeViewer = lazy(() => import('./CodeViewer'));

interface TextBodyViewerProps {
  /** Raw body text as the server delivered it. */
  text: string;
  /** MIME the server declared. Used as the starting point for the
   *  sniffer; may be generic (text/plain, octet-stream, empty). */
  declaredMime: string;
  /** Active search query; passed through to the Monaco viewer for inline
   *  highlighting + scroll-to-Nth-match. */
  searchQuery?: string;
  /** 0-based index of the specific match the user clicked. */
  searchMatchIndex?: number;
  /** Trailing toolbar action behind a divider (e.g. an override CTA).
   *  Opt-in so consumers that don't want it keep a plain toolbar. */
  toolbarAction?: React.ReactNode;
  /** Far-right toolbar controls (e.g. dual-view mode buttons). */
  toolbarTrailing?: React.ReactNode;
}

export default function TextBodyViewer({
  text,
  declaredMime,
  searchQuery,
  searchMatchIndex,
  toolbarAction,
  toolbarTrailing,
}: TextBodyViewerProps) {
  const t = useT();
  const sniffed = useSniffedContent(text, declaredMime);
  const kind = readingKindOf(sniffed.effectiveMime);
  const lang = kind === null ? null : READING_GRAMMAR[kind];

  // Pretty-print is ON for a body that has a kind to lay out, so users
  // don't have to hunt for the toggle for the common case. Turning it off
  // holds for the kind it was turned off on: when an override changes the
  // kind, the newly recognised content is laid out again.
  const [turnedOffFor, setTurnedOffFor] = useState<BodyReadingKind | null>(null);
  const prettyPrint = kind !== null && turnedOffFor !== kind;
  const [cursorInfo, setCursorInfo] = useState<string | null>(null);

  // A search-jump into a body the sniffer already recognises (generic
  // mime carrying JSON/XML/…) auto-applies the suggested parse: the
  // user searched for content INSIDE the body, and the plain-text
  // branch it would otherwise land in can't highlight or scroll to the
  // match. Manual opens keep the explicit "parse" affordance.
  const { suggestion, applyOverride } = sniffed;
  useEffect(() => {
    if (!searchQuery || lang || suggestion === null) return;
    applyOverride(suggestion);
  }, [searchQuery, lang, suggestion, applyOverride]);

  const togglePrettyPrint = useCallback(() => setTurnedOffFor((off) => (off === kind ? null : kind)), [kind]);
  const handleCursorChange = useCallback(
    (line: number, col: number) => setCursorInfo(t('panel.inspector.viewer.cursorInfo', { line, col })),
    [t],
  );

  // Decode affordance for the plain-text branch — the Monaco branch
  // carries its own inside CodeViewer, so detection only runs here when
  // the body renders as a <pre> (exactly where base64/url-encoded
  // plain-text bodies land). `allowJwt`: no underline plane on a <pre>,
  // so a wholly-JWT body rides the chip too.
  const { decodeChip, decodeModal } = useWholeBufferDecode({ value: text, readOnly: true, enabled: !lang, allowJwt: true });

  const reading = useBodyForReading(text, prettyPrint ? kind : null);
  // Asked for and not to be had: the body is drawn as sent, and the
  // toggle says so instead of reading as on.
  const shownAsSent = prettyPrint && !reading.pending && reading.formatted === null;
  const toggle =
    kind === null
      ? {}
      : {
          prettyPrint: prettyPrint && !shownAsSent,
          prettyPrintUnavailable: shownAsSent,
          onTogglePrettyPrint: togglePrettyPrint,
        };

  // While Prettier is running on an already-known-language body, show
  // a skeleton — prevents a flash of unformatted content.
  if (reading.pending) {
    return (
      <div className="dt-response-view">
        <div className="dt-response-view-content">
          <Skeleton />
        </div>
        <TextBodyToolbar
          {...toggle}
          suggestedFormat={sniffed.suggestion}
          override={sniffed.override}
          onApplyOverride={sniffed.applyOverride}
          onClearOverride={sniffed.clearOverride}
          action={toolbarAction}
          trailing={toolbarTrailing}
        />
      </div>
    );
  }

  const displayText = reading.formatted ?? text;
  const lineInfo = cursorInfo ?? t('panel.inspector.viewer.lineCount', { count: displayText.split('\n').length });

  const content = lang ? (
    <Suspense fallback={<Skeleton />}>
      <CodeViewer
        value={displayText}
        language={lang}
        onCursorChange={handleCursorChange}
        searchQuery={searchQuery || undefined}
        searchMatchIndex={searchMatchIndex}
      />
    </Suspense>
  ) : (
    <div className="dt-body-pre-wrap">
      {decodeChip}
      <pre className="dt-body-pre">{displayText}</pre>
      {decodeModal}
    </div>
  );

  return (
    <div className="dt-response-view">
      <div className="dt-response-view-content">{content}</div>
      <TextBodyToolbar
        {...toggle}
        lineInfo={lineInfo}
        suggestedFormat={sniffed.suggestion}
        override={sniffed.override}
        onApplyOverride={sniffed.applyOverride}
        onClearOverride={sniffed.clearOverride}
        action={toolbarAction}
        trailing={toolbarTrailing}
      />
    </div>
  );
}
