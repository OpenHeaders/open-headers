/**
 * SpecVisualMembers — a list of plain values on a spec's page: the
 * values a schema allows, the tags an operation names. Every member the
 * text lists stands as a chip, as the text says it, with a press of its
 * own that asks for the member to be held no longer; a press after the
 * last makes a field a new member is typed in (`SpecVisualInput`). The
 * spec's tab writes both. Nothing typed and nothing taken is kept here:
 * the chips follow the text. A list that holds no member yet is that
 * press alone.
 *
 * A member that names a part of the text — a tag the document lists —
 * reads as the link that leads to it, and says what the text says of
 * the part when the pointer rests on its chip.
 *
 * A new member is one of the kind the list's members are, so a text
 * that is none of that kind — no number in a list of numbers — is
 * marked and never given; nor is a value the list holds already
 * (`spec-value-members`). A member that says no text reads as the card
 * reads it, as two quotes.
 *
 * Where a member is one of an open set — a tag — the field stands over
 * the set's known members the list holds none of (`SpecVisualKnown`):
 * one is given by a press on it, or typed as any other text is.
 *
 * Enter gives the text typed and hands the focus back to the press, so
 * the next member is one press away and the page's keys go on from it;
 * a field that was left gives its text and takes no focus back; Escape
 * gives none. A member's own press goes with its chip: where the focus
 * goes then is the page's to say.
 */

import { PlusOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Tag } from 'antd';
import type React from 'react';
import { useRef, useState } from 'react';
import { PartLink } from '../../panels/spec-preview/SpecCardView';
import { type SpecValueMembers, specMemberRefuses } from '../spec-value-members';
import SpecVisualInput from './SpecVisualInput';
import SpecVisualKnown from './SpecVisualKnown';
import './spec-visual.css';

const CHIP_STYLE: React.CSSProperties = { fontSize: 11, lineHeight: '16px', marginInlineEnd: 4 };
const FIELD_STYLE: React.CSSProperties = { fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 'inherit' };

interface SpecVisualMembersProps {
  list: SpecValueMembers;
  /** A member that is a part of the same text moves the focus there. */
  onReveal: (outlineKey: string) => void;
  /** A value for the list to hold from now on, or to hold no longer. */
  onMember: (text: string, held: boolean) => void;
}

const SpecVisualMembers: React.FC<SpecVisualMembersProps> = ({ list, onReveal, onMember }) => {
  const t = useT();
  const [typing, setTyping] = useState(false);
  const closedByKeyRef = useRef(false);
  // The press stands again once the field is gone: it takes the focus where a key closed the field.
  const holdFocus = (press: HTMLButtonElement | null) => {
    if (press === null || !closedByKeyRef.current) return;
    closedByKeyRef.current = false;
    press.focus({ preventScroll: true });
  };
  const refuses = (typed: string) => specMemberRefuses(list, typed);
  const give = (typed: string | null, left: boolean) => {
    closedByKeyRef.current = !left;
    setTyping(false);
    if (typed !== null) onMember(typed, true);
  };
  return (
    <span data-testid="spec-visual-members">
      {list.members.map((member, index) => {
        const reads = member === '' ? '""' : member;
        const part = list.parts?.get(member);
        return (
          <Tag
            // biome-ignore lint/suspicious/noArrayIndexKey: a list may hold one value twice, in the text's order
            key={index}
            closable={{ 'aria-label': t('workbench.editors.spec.visual.removeMember', { value: reads }) }}
            onClose={(event) => {
              // The chip stands until the text says the member is gone.
              event.preventDefault();
              onMember(member, false);
            }}
            style={CHIP_STYLE}
            title={part?.detail}
            data-testid="spec-visual-member"
            data-value={member}
          >
            {part !== undefined ? (
              <PartLink outlineKey={part.outlineKey} onReveal={onReveal}>
                {reads}
              </PartLink>
            ) : (
              reads
            )}
          </Tag>
        );
      })}
      {typing && list.known !== undefined ? (
        <SpecVisualKnown
          text=""
          known={list.known}
          refuses={refuses}
          onGive={give}
          style={FIELD_STYLE}
          testId="spec-visual-member-input"
        />
      ) : typing ? (
        <SpecVisualInput
          text=""
          refuses={refuses}
          onGive={give}
          fit
          style={FIELD_STYLE}
          testId="spec-visual-member-input"
        />
      ) : (
        <button
          ref={holdFocus}
          type="button"
          className="oh-spec-visual-value oh-spec-visual-add"
          aria-label={t('workbench.editors.spec.visual.add')}
          onClick={() => setTyping(true)}
          data-testid="spec-visual-member-add"
        >
          <PlusOutlined />
        </button>
      )}
    </span>
  );
};

export default SpecVisualMembers;
