/**
 * SpecVisualAdd — the press after the last member of a list on a spec's
 * page, and the field it makes for a new one. The field is its host's:
 * it gives a member, or none, and says whether it was left for another
 * control. Nothing given is kept here: the list follows the text.
 *
 * After the members of a list on their own line it is its mark alone.
 * At the foot of entries that stand one under another — a response's
 * headers — it is a line of its own and says what it adds in words
 * (`label`), in the letters of the page's quiet words. A press whose
 * field writes no member more — a schema written as a reference — says
 * those words with no mark before them (`plain`).
 *
 * A member given by a key or a press of the field's own hands the focus
 * back to the press, so the next member is one press away and the
 * page's keys go on from it; a field that was left takes no focus back.
 * Nor does a press that goes with what it gives (`leaves`) — a schema
 * written as a reference has that foot no longer: the focus is then
 * its host's to keep.
 */

import { PlusOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { useRef, useState } from 'react';
import './spec-visual.css';

/** What a field gives: a member, or none, and whether it was left for another control. */
export type SpecVisualGive = (given: string | null, left: boolean) => void;

interface SpecVisualAddProps {
  /** The field the press makes. */
  field: (give: SpecVisualGive) => React.ReactNode;
  /** A member for the list to hold from now on. */
  onGive: (given: string) => void;
  /** What the press adds, in words, where it stands on a line of its own; the mark alone without. */
  label?: string;
  /** The press says its words alone: what it writes is no member more — a schema written as a reference. */
  plain?: boolean;
  /** What the field gives takes the press away with it: the press takes no focus back for it. */
  leaves?: boolean;
  testId: string;
}

const SpecVisualAdd: React.FC<SpecVisualAddProps> = ({
  field,
  onGive,
  label,
  plain = false,
  leaves = false,
  testId,
}) => {
  const t = useT();
  const [open, setOpen] = useState(false);
  const closedByKeyRef = useRef(false);
  // The press stands again once the field is gone: it takes the focus where a key closed the field.
  const holdFocus = (press: HTMLButtonElement | null) => {
    if (press === null || !closedByKeyRef.current) return;
    closedByKeyRef.current = false;
    press.focus({ preventScroll: true });
  };
  const give: SpecVisualGive = (given, left) => {
    closedByKeyRef.current = !left && !(leaves && given !== null);
    setOpen(false);
    if (given !== null) onGive(given);
  };
  return open ? (
    field(give)
  ) : (
    <button
      ref={holdFocus}
      type="button"
      className={
        label !== undefined
          ? 'oh-spec-visual-tool oh-spec-visual-add-worded'
          : 'oh-spec-visual-value oh-spec-visual-add'
      }
      aria-label={label === undefined ? t('workbench.editors.spec.visual.add') : undefined}
      onClick={() => setOpen(true)}
      data-testid={testId}
    >
      {!(plain && label !== undefined) && <PlusOutlined />}
      {label}
    </button>
  );
};

export default SpecVisualAdd;
