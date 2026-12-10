/**
 * SpecVisualAdd — the press after the last member of a list on a spec's
 * page, and the field it makes for a new one. The field is its host's:
 * it gives a member, or none, and says whether it was left for another
 * control. Nothing given is kept here: the list follows the text.
 *
 * A member given by a key or a press of the field's own hands the focus
 * back to the press, so the next member is one press away and the
 * page's keys go on from it; a field that was left takes no focus back.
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
  testId: string;
}

const SpecVisualAdd: React.FC<SpecVisualAddProps> = ({ field, onGive, testId }) => {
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
    closedByKeyRef.current = !left;
    setOpen(false);
    if (given !== null) onGive(given);
  };
  return open ? (
    field(give)
  ) : (
    <button
      ref={holdFocus}
      type="button"
      className="oh-spec-visual-value oh-spec-visual-add"
      aria-label={t('workbench.editors.spec.visual.add')}
      onClick={() => setOpen(true)}
      data-testid={testId}
    >
      <PlusOutlined />
    </button>
  );
};

export default SpecVisualAdd;
