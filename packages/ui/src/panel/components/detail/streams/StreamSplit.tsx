/**
 * StreamSplit — a message-stream grid over the sections that stand under
 * it, or beside it when the split is side by side. A section is a row
 * with its name — the detail pane's own disclosure row, the whole row the
 * press — over its body. The press folds the section to that row alone,
 * and the grid takes the room.
 *
 * An open section is a pane of the split, the line over it dragged as any
 * pane's. A folded section's row keeps its place in the order: atop the
 * next open section, or at the foot when none follows.
 *
 * Stacked, the grid is the pane that gives and takes the room: a section
 * that opens, folds or asks for a size of its own leaves the other
 * sections as tall as they were.
 *
 * Allotment captures its orientation at mount and ignores later
 * `vertical` prop changes, so the split remounts on `layout` change via
 * `key` — same discipline as the workbench request editor.
 */

import type { SplitLayout } from '@openheaders/ui/shared/split-layout';
import { Allotment, LayoutPriority } from 'allotment';
import type { ReactNode } from 'react';

export interface StreamSection {
  key: string;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The room the section opens at, in px; the split shares it out where none is given. */
  preferredSize?: number;
  body: ReactNode;
}

interface StreamSplitProps {
  layout: SplitLayout;
  sections: readonly StreamSection[];
  /** The grid. */
  children: ReactNode;
}

function SectionRow({ section }: { section: StreamSection }) {
  return (
    <details
      className="dt-section dt-stream-section-row"
      data-testid={`stream-section-${section.key}`}
      open={section.open}
    >
      <summary
        onClick={(event) => {
          // The fold is the caller's: the row follows it, never the element's own toggle.
          event.preventDefault();
          section.onOpenChange(!section.open);
        }}
      >
        {section.title}
      </summary>
    </details>
  );
}

export default function StreamSplit({ layout, sections, children }: StreamSplitProps) {
  const stacked = layout === 'vertical';
  // The folded rows that stand atop each open section, and those left for the foot.
  const rowsAbove = new Map<string, StreamSection[]>();
  let waiting: StreamSection[] = [];
  for (const section of sections) {
    if (section.open) {
      rowsAbove.set(section.key, waiting);
      waiting = [];
    } else waiting.push(section);
  }
  const anyOpen = sections.some((section) => section.open);
  const foot =
    waiting.length > 0 ? (
      <div className="dt-stream-split-foot">
        {waiting.map((section) => (
          <SectionRow key={section.key} section={section} />
        ))}
      </div>
    ) : null;

  const sectionPanes = sections.map((section) => (
    <Allotment.Pane key={section.key} minSize={84} preferredSize={section.preferredSize} visible={section.open}>
      {/* A hidden pane keeps its DOM mounted at size 0 — gate the
        content too so a folded section fully unmounts. */}
      {section.open && (
        <section className="dt-stream-section">
          {(rowsAbove.get(section.key) ?? []).map((folded) => (
            <SectionRow key={folded.key} section={folded} />
          ))}
          <SectionRow section={section} />
          <div className="dt-stream-section-body">{section.body}</div>
        </section>
      )}
    </Allotment.Pane>
  ));

  if (stacked) {
    return (
      <div className="dt-ws-split">
        <div className="dt-stream-split-panes">
          <Allotment key={layout} vertical proportionalLayout separator>
            <Allotment.Pane minSize={80} preferredSize="60%" priority={LayoutPriority.High}>
              {children}
            </Allotment.Pane>
            {sectionPanes}
          </Allotment>
        </div>
        {foot}
      </div>
    );
  }
  return (
    <div className="dt-ws-split">
      <div className="dt-stream-split-panes">
        <Allotment key={layout} proportionalLayout separator>
          <Allotment.Pane minSize={200} preferredSize="60%">
            {children}
          </Allotment.Pane>
          <Allotment.Pane minSize={160} visible={anyOpen}>
            {anyOpen && (
              <div className="dt-stream-split-side">
                <div className="dt-stream-split-panes">
                  <Allotment vertical proportionalLayout separator>
                    {sectionPanes}
                  </Allotment>
                </div>
                {foot}
              </div>
            )}
          </Allotment.Pane>
        </Allotment>
      </div>
      {!anyOpen && foot}
    </div>
  );
}
