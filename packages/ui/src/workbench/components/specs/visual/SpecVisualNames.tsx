/**
 * SpecVisualNames — a list of names on a spec's page, in a box as a
 * field's: the messages an operation or a reply lists, the servers a
 * channel is on, the traits a part takes. Every part the text
 * lists stands as a chip (`SpecVisualChip`), the link that leads to it,
 * with a press of its own that asks for the part to be listed no
 * longer; after the last, inside the box, stands the press that opens
 * the page's list of the parts the list can still name
 * (`SpecVisualAdd`, `SpecVisualPick`), and the one picked is asked to be
 * listed. The spec's tab writes both. Nothing picked and nothing taken
 * is kept here: the chips follow the text.
 *
 * A box that holds no name says what its press adds in words
 * (`spec-prompt-words`), by the word its label or its heading reads,
 * quiet as a field's own; one that holds a name has the press as its
 * mark alone. A list that names every part it can has no press.
 *
 * What the list holds that is none of the parts it can name stands
 * after them, a chip as the text writes it — in the warning colour
 * where the format rules it out — and its press takes it out.
 *
 * A chip's press goes with its chip, and the press that lists the last
 * part there is to name goes with it: where the focus goes then is the
 * page's to say (`leaves`).
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { theme } from 'antd';
import type React from 'react';
import { PartLink } from '../../panels/spec-preview/SpecCardView';
import type { SpecValueList } from '../spec-value-lists';
import SpecVisualAdd from './SpecVisualAdd';
import SpecVisualChip from './SpecVisualChip';
import SpecVisualPick from './SpecVisualPick';
import { OFFER_LIST_STYLE } from './spec-field-styles';
import { promptText } from './spec-prompt-words';
import './spec-visual.css';

const MONO = "'SF Mono', 'Fira Code', monospace";

interface SpecVisualNamesProps {
  list: SpecValueList;
  /** The word for what the list names, as the label or the heading it stands under reads; none where it has neither. */
  word: string | undefined;
  /** A name that is a part of the same text moves the focus there. */
  onReveal: (outlineKey: string) => void;
  /**
   * A reference for the list to hold from now on, or to hold no longer;
   * `leaves` where what was pressed leaves the page with it.
   */
  onListed: (written: string, listed: boolean, leaves: boolean) => void;
}

const SpecVisualNames: React.FC<SpecVisualNamesProps> = ({ list, word, onReveal, onListed }) => {
  const { token } = theme.useToken();
  const t = useT();
  const listed = list.parts.filter((part) => part.said);
  const offers = list.parts.filter((part) => !part.said);
  const holds = listed.length + list.strays.length > 0;
  return (
    <span className="oh-spec-visual-box" data-testid="spec-visual-names">
      {listed.map((part) => (
        <SpecVisualChip
          key={part.written}
          reads={part.name}
          value={part.written}
          onOut={() => onListed(part.written, false, true)}
          testId="spec-visual-names-part"
        >
          {part.outlineKey !== undefined ? (
            <PartLink outlineKey={part.outlineKey} onReveal={onReveal}>
              {part.name}
            </PartLink>
          ) : (
            part.name
          )}
        </SpecVisualChip>
      ))}
      {list.strays.map((stray, index) => (
        <SpecVisualChip
          // biome-ignore lint/suspicious/noArrayIndexKey: a list may hold one reference twice, in the text's order
          key={index}
          reads={stray.written}
          value={stray.written}
          onOut={() => onListed(stray.written, false, true)}
          testId="spec-visual-names-stray"
        >
          <span
            style={{ fontFamily: MONO, color: stray.ruledOut ? token.colorWarningText : token.colorTextSecondary }}
            data-ruled-out={stray.ruledOut}
          >
            {stray.written}
          </span>
        </SpecVisualChip>
      ))}
      {offers.length > 0 && (
        <SpecVisualAdd
          testId="spec-visual-names-add"
          {...(holds || word === undefined ? {} : { label: promptText(word, t), plain: true })}
          // The last part there is to name takes the press with it.
          leaves={offers.length === 1}
          onGive={(written) => onListed(written, true, offers.length === 1)}
          field={(give) => (
            <SpecVisualPick
              text=""
              options={offers.map(({ written, name }) => ({ value: written, label: name }))}
              onGive={give}
              style={OFFER_LIST_STYLE}
            />
          )}
        />
      )}
    </span>
  );
};

export default SpecVisualNames;
