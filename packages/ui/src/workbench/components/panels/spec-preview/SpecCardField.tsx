/**
 * SpecCardField — a field a section of a spec's card lists, in the two
 * ways a card draws one.
 *
 * A field listed by its name (`FieldRow`) — a parameter, a header, a
 * property of a schema — is one line, its description, and a fold. The
 * line has a column a kind of thing it says, down the section's list
 * (`spec-card.css`): its name, struck where it is no longer to be used,
 * its type, the reusable part it stands for, the word that says a call
 * or its schema requires it, and where a call carries it. Under the
 * line reads its description, as markdown in the row's letters. Under
 * that stands the fold of everything else it says (`SpecCardFieldFold`),
 * in one order: the ticks a host draws for the two marks, what the
 * document says beside its type, what a host stands for what it does
 * not say yet, and what it says by sections of its own — the examples a
 * parameter gives. A field that says none of these has no fold. One
 * its host lays open (`laid`) has all of it under its line with no fold
 * to press, and no line for what it does not say yet: each such thing
 * is a field of a section of its own there.
 *
 * What a part itself says under one of the document's keywords
 * (`FactRow`) is a label, then its value, with its marks and what a
 * host stands for what it lacks at the value's end. One the part does
 * not say yet has in its value's place what its host draws for it, and
 * the name its part goes by the host's press for another. The sentence
 * a field says of its list stands under its line (`note`).
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { theme } from 'antd';
import type React from 'react';
import { Fragment } from 'react';
import type { SpecCardField } from '../../specs/spec-card';
import SpecCardFieldFold from './SpecCardFieldFold';
import { markdownOf, STRUCK, StandsFor, TypeText } from './SpecCardRuns';
import type { Reveal, SpecCardDraws } from './spec-card-draws';
import { factWord, noteText, placeText } from './spec-card-words';

export interface SpecCardFieldProps extends SpecCardDraws {
  field: SpecCardField;
  /** The host's ticks for the list the field's type reads, where it says that list's place and the host ticks it. */
  ticks: React.ReactNode;
  onReveal: Reveal;
  /** What the field says by sections of its own, as its section draws them; null where it says none. */
  under: React.ReactNode;
}

type Drawn<Draws extends keyof SpecCardDraws> = Pick<SpecCardFieldProps, 'field' | Draws>;

/** What a field says beside its type, each after its keyword. */
const FactsRun: React.FC<Drawn<'drawValue' | 'drawList'>> = ({ field, drawValue, drawList }) => (
  <>
    {field.facts.map((fact, index) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: the facts of one field never reorder
      <Fragment key={index}>
        {index > 0 && ' · '}
        {fact.keyword !== undefined && `${fact.keyword}: `}
        {fact.at !== undefined && drawValue !== undefined ? (
          // A press shows a box around it: room for the box beside the words it stands between.
          <span style={{ marginInline: 3 }}>{drawValue(fact.at, fact.text)}</span>
        ) : (
          ((fact.listAt !== undefined ? drawList?.(fact.listAt) : null) ?? fact.text)
        )}
      </Fragment>
    ))}
  </>
);

/** The word that says a field is required, as the card says it where no host ticks it. */
const RequiredWord: React.FC<{ word: string }> = ({ word }) => (
  <span className="oh-spec-card-required" data-testid="spec-card-field-required">
    {word}
  </span>
);

/** The tick a host draws for a required field, where the text takes the mark anew; null where it draws none. */
function requiredTick({ field, drawMark, drawFlag }: Drawn<'drawMark' | 'drawFlag'>, word: string): React.ReactNode {
  if (field.requiredAt !== undefined && drawMark !== undefined) {
    return drawMark(field.requiredAt, field.name, field.required, word);
  }
  if (field.requiredSaidAt !== undefined && drawFlag !== undefined) {
    return drawFlag(field.requiredSaidAt, field.required, word);
  }
  return null;
}

/** The tick a host draws for a field that is no longer to be used; null where it draws none: the card strikes the name. */
function deprecatedTick({ field, drawFlag }: Drawn<'drawFlag'>, word: string): React.ReactNode {
  if (field.deprecatedSaidAt === undefined || drawFlag === undefined) return null;
  return drawFlag(field.deprecatedSaidAt, field.deprecated, word, true);
}

function fieldDescription({ field, drawText }: Drawn<'drawText'>): React.ReactNode {
  const { description, descriptionAt } = field;
  if (description === undefined) return null;
  const drawn = markdownOf(description, true);
  return descriptionAt !== undefined && drawText !== undefined ? drawText(descriptionAt, description, drawn) : drawn;
}

export const FieldRow: React.FC<SpecCardFieldProps> = ({ field, ticks, onReveal, under, ...draws }) => {
  const { drawValue, drawList, drawText, drawMark, drawFlag, drawMore } = draws;
  const t = useT();
  const required = t('workbench.editors.spec.preview.required');
  const mark = requiredTick({ field, drawMark, drawFlag }, required);
  const flag = deprecatedTick({ field, drawFlag }, t('workbench.editors.spec.preview.deprecated'));
  const laid = field.laid === true;
  // What a field laid open does not say yet stands in place, each a field of a section of its own.
  const more = field.at !== undefined && !laid ? (drawMore?.(field.at, 'fold') ?? null) : null;
  const description = fieldDescription({ field, drawText });
  const marked = mark !== null || flag !== null;
  const says = field.facts.length > 0;
  const beyond = (
    <>
      {marked && (
        <div className="oh-spec-card-prop-ticks" data-testid="spec-card-field-ticks">
          {mark}
          {flag}
        </div>
      )}
      {says && (
        <div className="oh-spec-card-prop-facts" data-testid="spec-card-field-facts">
          <FactsRun field={field} drawValue={drawValue} drawList={drawList} />
        </div>
      )}
      {more}
      {under !== null && (
        <div className="oh-spec-card-prop-under" data-testid="spec-card-field-under">
          {under}
        </div>
      )}
    </>
  );
  return (
    <div className="oh-spec-card-prop" data-testid="spec-card-field" data-field={field.name}>
      <span
        className="oh-spec-card-prop-name"
        style={field.deprecated ? STRUCK : undefined}
        data-testid="spec-card-field-name"
      >
        {field.name}
      </span>
      {(ticks !== null || field.type.length > 0) && (
        <span className="oh-spec-card-prop-type" data-testid="spec-card-field-type">
          {ticks ?? <TypeText parts={field.type} onReveal={onReveal} drawValue={drawValue} />}
        </span>
      )}
      {field.ref !== undefined && (
        <span className="oh-spec-card-prop-ref" data-testid="spec-card-field-ref">
          <StandsFor part={field.ref} onReveal={onReveal} drawValue={drawValue} />
        </span>
      )}
      {field.required && (
        <span className="oh-spec-card-prop-required">
          <RequiredWord word={required} />
        </span>
      )}
      {field.place !== undefined && (
        <span className="oh-spec-card-prop-place" data-testid="spec-card-field-place" data-place={field.place}>
          {placeText(field.place, t)}
        </span>
      )}
      {description !== null && (
        <div className="oh-spec-card-prop-description" data-testid="spec-card-field-description">
          {description}
        </div>
      )}
      {(marked || says || more !== null || under !== null) &&
        (laid ? (
          <div className="oh-spec-card-prop-laid" data-testid="spec-card-field-laid">
            {beyond}
          </div>
        ) : (
          <SpecCardFieldFold>{beyond}</SpecCardFieldFold>
        ))}
    </div>
  );
};

/** The label is the word for the keyword where there is one, and the keyword as the document wrote it otherwise. */
export const FactRow: React.FC<SpecCardFieldProps> = ({
  field,
  ticks,
  onReveal,
  drawValue,
  drawList,
  drawText,
  drawMark,
  drawFlag,
  drawMore,
  drawLack,
  drawRename,
  drawName,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const required = t('workbench.editors.spec.preview.required');
  const mark = requiredTick({ field, drawMark, drawFlag }, required);
  const flag = deprecatedTick({ field, drawFlag }, t('workbench.editors.spec.preview.deprecated'));
  const description = fieldDescription({ field, drawText });
  const word = factWord(field.name, t);
  const lacked = field.lacks !== undefined ? (drawLack?.(field.lacks, word ?? field.name, 'value') ?? null) : null;
  const [named] = field.type;
  const renamed =
    field.renames !== undefined && named !== undefined ? (drawRename?.(field.renames, named.text) ?? null) : null;
  return (
    <div
      className="oh-spec-card-fact"
      data-testid="spec-card-field"
      data-field={field.name}
      data-lacked={field.lacks !== undefined ? true : undefined}
    >
      <span
        className={word !== null ? 'oh-spec-card-fact-label' : 'oh-spec-card-fact-label oh-spec-card-fact-keyword'}
        style={field.deprecated ? STRUCK : undefined}
        // A worded label says on hover the keyword the document writes, where it writes one.
        title={word !== null && field.unkeyed !== true ? field.name : undefined}
        data-testid="spec-card-fact-label"
      >
        {word ?? field.name}
      </span>
      <span className="oh-spec-card-fact-value" data-testid="spec-card-fact-value">
        {lacked ??
          renamed ??
          ticks ??
          (field.type.length > 0 && (
            <TypeText
              parts={field.type}
              onReveal={onReveal}
              drawValue={drawValue}
              drawName={drawName}
              plain
              marks={field.marks === true}
            />
          ))}
        {field.ref !== undefined && <StandsFor part={field.ref} onReveal={onReveal} drawValue={drawValue} />}
        {field.facts.length > 0 && (
          <span style={{ color: token.colorTextSecondary, overflowWrap: 'anywhere' }}>
            <FactsRun field={field} drawValue={drawValue} drawList={drawList} />
          </span>
        )}
        {mark ?? (field.required && <RequiredWord word={required} />)}
        {flag}
        {field.at !== undefined && drawMore?.(field.at, 'line')}
      </span>
      {description !== null && (
        <div className="oh-spec-card-fact-description" data-testid="spec-card-field-description">
          {description}
        </div>
      )}
      {field.note !== undefined && (
        <div
          className="oh-spec-card-fact-description oh-spec-card-fact-note"
          data-testid="spec-card-field-note"
        >
          {noteText(field.note, t)}
        </div>
      )}
    </div>
  );
};
