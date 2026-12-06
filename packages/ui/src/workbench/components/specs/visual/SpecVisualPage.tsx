/**
 * SpecVisualPage — a spec tab's Visual face: the text read as one page.
 * The document's head, then each section the text holds with its parts
 * as rows; Components lists a group for each kind of reusable part.
 *
 * The page has one focus, the caret of the spec's tab. The row of the
 * caret's part is the open one and is brought into view, so a sidebar
 * row, a name in a card and a problem's row lead here as they lead the
 * text; a row's own press moves the caret to its part, or folds the row
 * it is in. Nothing here changes the text.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Typography, theme } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SpecCardSections } from '../../panels/spec-preview/SpecCardView';
import { specOutlineGroupLabel } from '../../sidebar/spec-outline-rows';
import type { SpecPage, SpecPageRow } from '../spec-page';
import SpecVisualRow from './SpecVisualRow';
import type { SpecVisual } from './use-spec-visual';

const MONO = "'SF Mono', 'Fira Code', monospace";

function pageRows(page: SpecPage | null): SpecPageRow[] {
  if (page === null) return [];
  return page.sections.flatMap((section) => [...section.rows, ...section.groups.flatMap((group) => group.rows)]);
}

/** The deepest key of a chain that `holds` one. */
function deepest<T>(chain: readonly string[], held: (key: string) => T | undefined): T | undefined {
  for (let index = chain.length - 1; index >= 0; index--) {
    const found = held(chain[index]);
    if (found !== undefined) return found;
  }
  return undefined;
}

interface SpecVisualPageProps {
  visual: SpecVisual;
  /** The name a document with no title goes by: the spec's. */
  fallbackTitle: string;
  /** Moves the caret of the spec's tab to the part with this outline key. */
  onReveal: (outlineKey: string) => void;
}

const SpecVisualPage: React.FC<SpecVisualPageProps> = ({ visual, fallbackTitle, onReveal }) => {
  const { token } = theme.useToken();
  const t = useT();
  const { source, page, chain, behind } = visual;
  const containerRef = useRef<HTMLDivElement>(null);

  const rowKeys = useMemo(() => new Set(pageRows(page).map((row) => row.outlineKey)), [page]);
  const focusKey = useMemo(
    () => deepest(chain, (key) => (rowKeys.has(key) ? key : undefined)) ?? null,
    [chain, rowKeys],
  );
  // A fold holds for the caret's part as it stood at the press: the chain is a new one once the caret
  // reaches another part, and the row of the part it reaches opens.
  const [folded, setFolded] = useState<readonly string[] | null>(null);
  const openKey = folded === chain ? null : focusKey;

  const handleToggle = useCallback(
    (outlineKey: string) => {
      if (outlineKey === openKey) {
        setFolded(chain);
        return;
      }
      setFolded(null);
      onReveal(outlineKey);
    },
    [openKey, chain, onReveal],
  );

  // The focus brought into view: the caret's part, else the group it is in; the head for a caret above
  // every part. `page` is among the reasons so a text read anew is followed too.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a page read anew holds new rows to bring into view
  useEffect(() => {
    const container = containerRef.current;
    if (container === null) return;
    if (chain.length === 0) {
      container.scrollTop = 0;
      return;
    }
    const drawn = new Map<string, Element>();
    for (const element of container.querySelectorAll('[data-part-key]')) {
      drawn.set(element.getAttribute('data-part-key') ?? '', element);
    }
    const target = deepest(chain, (key) => drawn.get(key));
    if (target === undefined) return;
    const view = container.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    if (box.top < view.top || box.bottom > view.bottom) target.scrollIntoView({ block: 'start' });
  }, [chain, page]);

  const row = (item: SpecPageRow) => (
    <SpecVisualRow
      key={item.outlineKey}
      row={item}
      open={item.outlineKey === openKey}
      source={source}
      onToggle={handleToggle}
      onReveal={onReveal}
    />
  );

  return (
    <div
      ref={containerRef}
      style={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'none', padding: '4px 12px 24px' }}
      data-testid="spec-visual"
    >
      {page === null ? (
        <Typography.Text type="secondary" style={{ fontSize: 11 }} data-testid="spec-visual-none">
          {t('workbench.editors.spec.visual.none')}
        </Typography.Text>
      ) : (
        <div style={{ maxWidth: 1000, fontSize: 12 }}>
          {behind && (
            <div
              style={{ color: token.colorWarningText, fontSize: 11, marginBottom: 8 }}
              data-testid="spec-visual-behind"
            >
              {t('workbench.editors.spec.visual.behind')}
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 8 }}>
            <span style={{ fontSize: 18, fontWeight: 600, overflowWrap: 'anywhere' }} data-testid="spec-visual-title">
              {page.head.title === '' ? fallbackTitle : page.head.title}
            </span>
            {page.head.subtitle !== undefined && (
              <span style={{ color: token.colorTextSecondary, fontFamily: MONO, fontSize: 12 }}>
                {page.head.subtitle}
              </span>
            )}
          </div>
          <SpecCardSections card={page.head} onReveal={onReveal} />
          {page.sections.map((section) => (
            <section key={section.outlineKey} data-testid="spec-visual-section" data-section={section.outlineKey}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: 8,
                  margin: '24px 0 6px',
                  paddingBottom: 5,
                  borderBottom: `1px solid ${token.colorSplit}`,
                  scrollMarginTop: 8,
                }}
                data-part-key={section.outlineKey}
              >
                <span style={{ fontSize: 14, fontWeight: 600 }}>
                  {specOutlineGroupLabel(section.outlineKey, t) ?? section.text}
                </span>
                <span style={{ color: token.colorTextTertiary }}>{section.count}</span>
              </div>
              {section.rows.map(row)}
              {section.groups.map((group) => (
                <div key={group.outlineKey} data-testid="spec-visual-group" data-group={group.outlineKey}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: 8,
                      margin: '14px 0 2px',
                      paddingBottom: 4,
                      borderBottom: `1px solid ${token.colorSplit}`,
                      scrollMarginTop: 8,
                    }}
                    data-part-key={group.outlineKey}
                  >
                    <span style={{ fontWeight: 600, color: token.colorTextSecondary }}>
                      {specOutlineGroupLabel(group.outlineKey, t) ?? group.text}
                    </span>
                    <span style={{ color: token.colorTextTertiary, fontSize: 11 }}>{group.rows.length}</span>
                  </div>
                  {group.rows.map(row)}
                </div>
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
};

export default SpecVisualPage;
