/**
 * SpecVisualMembers — a list of plain values on a spec's page: the
 * values a schema allows, the tags an operation names, the scopes a way
 * to sign in asks of a scheme. Every member the
 * text lists stands as a chip, as the text says it, with a press of its
 * own that asks for the member to be held no longer (`SpecVisualChip`);
 * a press after the last makes a field a new member is typed in
 * (`SpecVisualAdd`, `SpecVisualInput`). The spec's tab writes both.
 * Nothing typed and nothing taken is kept here: the chips follow the
 * text. A list that holds no member yet is that press alone.
 *
 * A member that names a part of the text — a tag the document lists —
 * reads as the link that leads to it, and says what the text says of
 * the part when the pointer rests on its chip.
 *
 * A new member is one of the kind the list's members are, so a text
 * that is none of that kind — no number in a list of numbers — is
 * marked and never given; nor is a value the list holds already
 * (`spec-value-members`). A member that says no text reads as the card
 * reads it, as two quotes. Members its host says are written in the
 * letters of code — scopes — read so in their chips and in the field.
 *
 * Where a member is one of an open set — a tag, a scope — the field stands over
 * the set's known members the list holds none of (`SpecVisualKnown`):
 * one is given by a press on it, or typed as any other text is.
 *
 * Enter gives the text typed and hands the focus back to the press, so
 * the next member is one press away and the page's keys go on from it;
 * a field that was left gives its text and takes no focus back; Escape
 * gives none. A member's own press goes with its chip: where the focus
 * goes then is the page's to say.
 */

import type React from 'react';
import { CODE_STYLE, PartLink } from '../../panels/spec-preview/SpecCardView';
import { type SpecValueMembers, specMemberRefuses } from '../spec-value-members';
import SpecVisualAdd from './SpecVisualAdd';
import SpecVisualChip from './SpecVisualChip';
import SpecVisualInput from './SpecVisualInput';
import SpecVisualKnown from './SpecVisualKnown';

const FIELD_STYLE: React.CSSProperties = { fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 'inherit' };
const CODE_FIELD_STYLE: React.CSSProperties = { ...FIELD_STYLE, ...CODE_STYLE };

interface SpecVisualMembersProps {
  list: SpecValueMembers;
  /** The members are written in the letters of code. */
  code?: boolean;
  /** A member that is a part of the same text moves the focus there. */
  onReveal: (outlineKey: string) => void;
  /** A value for the list to hold from now on, or to hold no longer. */
  onMember: (text: string, held: boolean) => void;
}

const SpecVisualMembers: React.FC<SpecVisualMembersProps> = ({ list, code = false, onReveal, onMember }) => {
  const { known } = list;
  const refuses = (typed: string) => specMemberRefuses(list, typed);
  const fieldStyle = code ? CODE_FIELD_STYLE : FIELD_STYLE;
  return (
    <span data-testid="spec-visual-members">
      {list.members.map((member, index) => {
        const reads = member === '' ? '""' : member;
        const said = code ? <span style={CODE_STYLE}>{reads}</span> : reads;
        const part = list.parts?.get(member);
        return (
          <SpecVisualChip
            // biome-ignore lint/suspicious/noArrayIndexKey: a list may hold one value twice, in the text's order
            key={index}
            reads={reads}
            value={member}
            title={part?.detail}
            onOut={() => onMember(member, false)}
            testId="spec-visual-member"
          >
            {part !== undefined ? (
              <PartLink outlineKey={part.outlineKey} onReveal={onReveal}>
                {said}
              </PartLink>
            ) : (
              said
            )}
          </SpecVisualChip>
        );
      })}
      <SpecVisualAdd
        testId="spec-visual-member-add"
        onGive={(typed) => onMember(typed, true)}
        field={(give) =>
          known !== undefined ? (
            <SpecVisualKnown
              text=""
              known={known}
              refuses={refuses}
              onGive={give}
              style={fieldStyle}
              testId="spec-visual-member-input"
            />
          ) : (
            <SpecVisualInput
              text=""
              refuses={refuses}
              onGive={give}
              fit
              style={fieldStyle}
              testId="spec-visual-member-input"
            />
          )
        }
      />
    </span>
  );
};

export default SpecVisualMembers;
