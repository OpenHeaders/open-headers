/**
 * Bottom toolbar for the text-body viewer. Owns the pretty-print
 * toggle, the sniffer "parse as X / revert" pill, and a cursor-info
 * readout. Binary-mode selection lives in a different toolbar
 * (`ResponseViewerToolbar`) because those controls are specific to
 * response bodies.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type { DetectedFormat } from '../../data/content-sniff';
import { detectedFormatLabel } from '../../data/content-sniff';

interface TextBodyToolbarProps {
  prettyPrint?: boolean;
  /** The body was asked to be laid out and is shown as sent: nothing in
   *  it to format, or it is past the size the formatter is run on. */
  prettyPrintUnavailable?: boolean;
  onTogglePrettyPrint?: () => void;
  lineInfo?: string;
  suggestedFormat?: DetectedFormat | null;
  override?: DetectedFormat | null;
  onApplyOverride?: (format: DetectedFormat) => void;
  onClearOverride?: () => void;
  /** Trailing action(s) after the controls, behind a divider (e.g. an
   *  override CTA). Stays with the left-aligned group. */
  action?: React.ReactNode;
  /** Extra controls rendered at the far right (e.g. dual-view mode
   *  buttons). */
  trailing?: React.ReactNode;
}

export default function TextBodyToolbar({
  prettyPrint,
  prettyPrintUnavailable,
  onTogglePrettyPrint,
  lineInfo,
  suggestedFormat,
  override,
  onApplyOverride,
  onClearOverride,
  action,
  trailing,
}: TextBodyToolbarProps) {
  const t = useT();
  return (
    <div className="dt-response-toolbar">
      <div className="dt-response-toolbar-left">
        {onTogglePrettyPrint && (
          <button
            type="button"
            className={`dt-response-toolbar-btn ${prettyPrint ? 'active' : ''}`}
            onClick={onTogglePrettyPrint}
            disabled={prettyPrintUnavailable}
            title={t(
              prettyPrintUnavailable
                ? 'panel.inspector.viewer.prettyPrintUnavailableTitle'
                : 'panel.inspector.viewer.prettyPrintTitle',
            )}
          >
            {'{ }'}
          </button>
        )}
        {override && onClearOverride ? (
          <button
            type="button"
            className="dt-response-toolbar-btn dt-response-toolbar-btn--override-active"
            onClick={onClearOverride}
            title={t('panel.inspector.viewer.revertTitle')}
          >
            {t('panel.inspector.viewer.parsedAsRevert', { format: detectedFormatLabel(override) })}
          </button>
        ) : suggestedFormat && onApplyOverride ? (
          <button
            type="button"
            className="dt-response-toolbar-btn dt-response-toolbar-btn--suggest"
            onClick={() => onApplyOverride(suggestedFormat)}
            title={t('panel.inspector.viewer.looksLikeTitle', { format: detectedFormatLabel(suggestedFormat) })}
          >
            {t('panel.inspector.viewer.looksLikeParse', { format: detectedFormatLabel(suggestedFormat) })}
          </button>
        ) : null}
        {lineInfo && <span className="dt-response-toolbar-info">{lineInfo}</span>}
        {action && (
          <>
            <span className="dt-toolbar-divider" aria-hidden="true" />
            {action}
          </>
        )}
      </div>
      {trailing}
    </div>
  );
}
