/**
 * RequestUrlBar — the method picker + URL input that lives in the
 * editor header's title slot. Owns the bidirectional URL↔Params sync:
 * editing the URL re-parses its query into the params table (preserving
 * row metadata via `mergeParamsFromUrl`) and re-derives the Path
 * Parameters rows from its `/:name` segments (`derivePathParamRows`),
 * and the displayed value folds the structured params back in via
 * `buildUrlDisplay`. On blur it
 * normalizes a scheme-less URL to `https://`. A socket-style URL
 * (`unix://`, `http+unix://`, `npipe://`) grows a one-line scaffold
 * under the input that rewrites it into a plain URL + the Unix-socket
 * setting, pre-filled from the recognized path.
 */

import { EntityField, REQUEST_PATHS } from '@openheaders/ui/shared/awareness';
import { detectImportSource } from '@openheaders/core/import';
import { buildUrlDisplay, parseUrlQuery, recognizeSocketUrl } from '@openheaders/core/utils';
import { Button, Typography } from 'antd';
import type React from 'react';
import { useMemo } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { ensureScheme, needsSchemeNormalization } from '@openheaders/ui/shared/fetch';
import { useImportText } from '../../hooks/ImportTextContext';
import HttpMethodSelect from '../shared/HttpMethodSelect';
import { type Draft, derivePathParamRows, draftParamsToQueryParams, mergeParamsFromUrl } from './draft';
import { centredLinePadding, useEditorSizes } from '../editor-sizes';
import { TEMPLATE_INPUT_LINE_HEIGHT, TemplateInput, type TemplateInputPathParams } from '../template-input';

interface RequestUrlBarProps {
  draft: Draft;
  setDraft: React.Dispatch<React.SetStateAction<Draft>>;
  /** Fired on Enter inside the URL field. */
  onSend: () => void;
  /** What stands after the address — the chip of the mock it lands on. */
  addressEnd?: React.ReactNode;
}

const RequestUrlBar: React.FC<RequestUrlBarProps> = ({ draft, setDraft, onSend, addressEnd }) => {
  const t = useT();
  const sizes = useEditorSizes();
  const importText = useImportText();
  const pathParams = useMemo<TemplateInputPathParams>(
    () => ({
      rows: draft.pathParams,
      onValueChange: (name, value) =>
        setDraft((d) => ({ ...d, pathParams: d.pathParams.map((row) => (row.key === name ? { ...row, value } : row)) })),
    }),
    [draft.pathParams, setDraft],
  );

  // Socket-style URL (unix://, http+unix://, npipe://) — no HTTP stack
  // dials these as-is; the app's contract is a plain URL plus the
  // Unix-socket setting. The scaffold names that split and applies it
  // in one click, pre-filled from the recognized path (the CTA law).
  const socketUrl = useMemo(() => recognizeSocketUrl(draft.url), [draft.url]);
  const applySocketUrl = (): void => {
    if (socketUrl === null) return;
    const url = `http://localhost${socketUrl.requestPath}`;
    setDraft((d) => ({
      ...d,
      url,
      pathParams: derivePathParamRows(url, d.pathParams),
      unixSocketPath: socketUrl.socketPath,
    }));
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
      <EntityField path={REQUEST_PATHS.method}>
        <HttpMethodSelect value={draft.method} onChange={(method) => setDraft((d) => ({ ...d, method }))} />
      </EntityField>
      <EntityField path={REQUEST_PATHS.url}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TemplateInput
          value={buildUrlDisplay(draft.url, draftParamsToQueryParams(draft.params))}
          onChange={(next) => {
            const parsed = parseUrlQuery(next);
            setDraft((d) => ({
              ...d,
              url: parsed.base,
              params: mergeParamsFromUrl(parsed.params, d.params),
              pathParams: derivePathParamRows(parsed.base, d.pathParams),
            }));
          }}
          placeholder={t('workbench.editors.request.url.placeholder')}
          size="small"
          // An unresolved token paints ITSELF (red ref, red path token)
          // plus the right-end dot — never the whole bar's border: the
          // send goes out as written, so the bar is not in error.
          flagUnresolved
          // Each `:name` segment paints from its Path Parameters row —
          // blue filled, red when it would go out as written — so the
          // state reads from any tab, and its hover popover writes the
          // row's value back by name (the rows are the URL's own, so
          // the name always has a row while the token is in the bar).
          pathParams={pathParams}
          // Same treatment as the request table's cells: a long URL shows
          // an ellipsis when idle and, on focus, word-wraps + auto-grows
          // (up to ~5 rows, then inner-scrolls) so it's comfortably
          // editable. The header grows with it (see `.rules-editor-header`
          // min-height). Single-line semantics stay — Enter still sends.
          expandOnFocus
          style={{
            width: '100%',
            minWidth: 0,
            fontFamily: "'SF Mono', monospace",
            fontSize: sizes.cellText,
            // Center the collapsed line inside the small field's height
            // with symmetric padding — padding (unlike a taller
            // line-height) keeps the line box identical collapsed vs
            // focus-expanded, so the text doesn't shift vertically on click.
            padding: `${centredLinePadding(sizes.control, sizes.cellText, TEMPLATE_INPUT_LINE_HEIGHT)}px 7px`,
          }}
          onPressEnter={onSend}
          // Pasting a curl command routes into the curl import flow
          // pre-filled (the hub's hand-off) instead of landing as a
          // garbage URL. Only curl is claimed — a pasted plain URL,
          // template, or anything else still pastes normally.
          onPasteIntercept={(text) => {
            if (!importText || detectImportSource(text).kind !== 'curl') return false;
            importText(text);
            return true;
          }}
          onBlur={() => {
            const trimmed = draft.url.trim();
            if (trimmed.length > 0 && needsSchemeNormalization(trimmed)) {
              const normalized = ensureScheme(trimmed);
              if (normalized !== draft.url) {
                setDraft((d) => ({ ...d, url: normalized }));
              }
            }
          }}
        />
        {socketUrl !== null && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }} data-testid="socket-url-cta">
            <Typography.Text type="secondary" style={{ fontSize: 11, minWidth: 0 }} ellipsis>
              {t('workbench.editors.request.url.socketCta', { path: socketUrl.socketPath })}
            </Typography.Text>
            <Button
              type="link"
              size="small"
              style={{ fontSize: 11, padding: 0, height: 'auto', flexShrink: 0 }}
              onClick={applySocketUrl}
              data-testid="socket-url-cta-apply"
            >
              {t('workbench.editors.request.url.socketCtaApply')}
            </Button>
          </div>
        )}
        </div>
      </EntityField>
      {addressEnd}
    </div>
  );
};

export default RequestUrlBar;
