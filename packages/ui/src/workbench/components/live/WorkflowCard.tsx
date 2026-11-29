/**
 * WorkflowCard — one section of the workflow view's panel (the workflows
 * redesign, Step panel; the workflow runs plan, Decisions log, S39): its
 * title with the `(i)` that says what the section is, what the section
 * offers at the head's right, its content, and a note at its foot. No
 * frame: one hairline sets a section off from the one above it.
 *
 * A section that folds has a caret before its title, and its whole head
 * row is the caret's press. Shut, it is one
 * line: its title, then what it holds in a word — and a dot where it
 * holds an error. What a caret was left at is the device's
 * (`section-folds`).
 *
 * The section's rules are the workbench's editor stylesheet's
 * (`.oh-wf-card`); a section lays its own content out with the classes
 * that stylesheet gives a section's rows and its column heads.
 */

import { type InfoPopoverContent, InfoTrigger } from '@openheaders/ui/shared/info-popover';
import type React from 'react';
import { useSectionFold } from './section-folds';

/** How a section folds. */
export interface SectionFold {
  /** The section's name on the device: one caret for the section on every step. */
  id: string;
  /** What the section holds, in a word — said on its line while it is shut. */
  summary?: React.ReactNode;
  /** Nothing is set in the section: it starts shut. */
  unset?: boolean;
  /** The section holds an error: its line wears a dot while it is shut. */
  error?: boolean;
}

interface Props {
  title: string;
  /** What the section is, behind the `(i)` after its title. */
  info?: InfoPopoverContent;
  /** How the section folds — absent, it is always open and has no caret. */
  fold?: SectionFold;
  /** One line under the head: what the section holds, in a sentence. */
  line?: React.ReactNode;
  /** At the head's right: a state's word, a switch, the section's action. */
  extra?: React.ReactNode;
  /** A note at the section's foot. */
  footer?: React.ReactNode;
  testId?: string;
  /** Canonical schema path of the field the section edits — read by field-focus awareness. */
  fieldPath?: string;
  /** The section's own element, for a panel that brings the section into view. */
  ref?: React.Ref<HTMLElement>;
  children?: React.ReactNode;
}

/**
 * A press that folds the section: on the head's own ground, on its title
 * or on its shut line — never on its mark, on what the head offers, or in
 * a popover one of them opened.
 */
function isHeadPress(e: React.MouseEvent<HTMLElement>): boolean {
  const target = e.target;
  if (!(target instanceof Element)) return false;
  if (target === e.currentTarget) return true;
  if (target.closest('.oh-info-trigger') !== null) return false;
  return target.closest('.oh-wf-card-heading, .oh-wf-card-summary') !== null;
}

const WorkflowCard: React.FC<Props> = ({
  title,
  info,
  fold,
  line,
  extra,
  footer,
  testId,
  fieldPath,
  ref,
  children,
}) => {
  const [open, toggle] = useSectionFold(fold?.id ?? '', fold?.unset === true);
  const shut = fold !== undefined && !open;

  return (
    <section
      ref={ref}
      className="oh-wf-card"
      data-testid={testId}
      data-field-path={fieldPath}
      data-shut={shut ? 'true' : undefined}
      data-error={shut && fold.error === true ? 'true' : undefined}
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the row is the caret's press, made wide */}
      <div
        className={fold !== undefined ? 'oh-wf-card-head oh-wf-card-head--fold' : 'oh-wf-card-head'}
        onClick={
          fold !== undefined
            ? (e) => {
                if (isHeadPress(e)) toggle();
              }
            : undefined
        }
        onKeyDown={() => {}}
      >
        <div className="oh-wf-card-heading">
          <h3 className="oh-wf-card-title">
            {fold !== undefined ? (
              <button type="button" className="oh-wf-caret" aria-expanded={open}>
                <span className="oh-wf-caret-glyph" aria-hidden="true">&#9654;</span>
                {title}
              </button>
            ) : (
              title
            )}
          </h3>
          {shut && fold.error === true && <span className="oh-wf-tab-dot" aria-hidden="true" />}
          {info !== undefined && <InfoTrigger content={info} />}
        </div>
        {shut ? <span className="oh-wf-card-summary">{fold.summary}</span> : extra}
      </div>
      {!shut && (
        <>
          {line !== undefined && <p className="oh-wf-card-line">{line}</p>}
          {children}
          {footer !== undefined && <div className="oh-wf-card-foot">{footer}</div>}
        </>
      )}
    </section>
  );
};

/** A field of a section: its label over its control. `wide` takes the whole line of fields laid out in columns. */
export const CardField: React.FC<{ label: string; wide?: boolean; children: React.ReactNode }> = ({
  label,
  wide = false,
  children,
}) => (
  <div className={wide ? 'oh-wf-field oh-wf-field--wide' : 'oh-wf-field'}>
    <span className="oh-wf-label">{label}</span>
    {children}
  </div>
);

export default WorkflowCard;
