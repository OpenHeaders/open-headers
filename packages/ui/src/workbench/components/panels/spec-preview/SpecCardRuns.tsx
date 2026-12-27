/**
 * The runs a line of a spec's card is made of: a name that leads to
 * its part, an operation's method or direction, a declared type, the
 * reusable part something stands for, and a description as its
 * markdown. Said once for the card's view, its rows and a host's page.
 */

import type { AsyncApiOperationAction } from '@openheaders/core/asyncapi';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { demoteImagesToLinks, MarkdownView } from '@openheaders/ui/shared/markdown';
import { Typography, theme } from 'antd';
import type React from 'react';
import { Fragment } from 'react';
import { METHOD_COLORS, methodTagText } from '../../sidebar/icons';
import { specOutlineActionMark } from '../../sidebar/spec-outline-rows';
import type { SpecCardTypePart } from '../../specs/spec-card';
import type { DrawName, DrawValue, Reveal } from './spec-card-draws';
import { SPEC_SMALL } from './spec-card-sizes';

export const MONO = "'SF Mono', 'Fira Code', monospace";
/** The chip a member of a list stands as: a scheme and a scope here, a value and a tag on a spec's page. */
export const CHIP_STYLE: React.CSSProperties = { fontSize: SPEC_SMALL, lineHeight: '16px', marginInlineEnd: 4 };
/** The letters of code a member is written in inside its chip, which sets its own: a scope here and on a spec's page. */
export const CODE_STYLE: React.CSSProperties = { fontFamily: MONO };
export const STRUCK: React.CSSProperties = { textDecoration: 'line-through' };

/**
 * A name that leads to its part — the app's link, reached by the
 * keyboard too. `quiet` where it stands as a heading or at a line's
 * end: the colour of the words around it, a link's under the pointer.
 */
export const PartLink: React.FC<{
  outlineKey: string;
  onReveal: Reveal;
  quiet?: boolean;
  children: React.ReactNode;
}> = ({ outlineKey, onReveal, quiet = false, children }) => (
  <Typography.Link
    role="link"
    tabIndex={0}
    className={quiet ? 'oh-spec-card-quiet-link' : undefined}
    style={{ fontSize: 'inherit', fontFamily: 'inherit' }}
    onClick={() => onReveal(outlineKey)}
    onKeyDown={(event) => {
      if (event.key === 'Enter') onReveal(outlineKey);
    }}
    data-testid="spec-card-go"
    data-outline-key={outlineKey}
  >
    {children}
  </Typography.Link>
);

/** An operation's method in a row of links: the request tree's tint, set from the row's left edge. */
export const MethodMark: React.FC<{ method: string }> = ({ method }) => (
  <span
    style={{
      display: 'inline-block',
      minWidth: 28,
      marginInlineEnd: 6,
      fontFamily: MONO,
      fontSize: 10,
      fontWeight: 700,
      color: METHOD_COLORS[method] ?? 'var(--ant-color-text)',
    }}
  >
    {methodTagText(method)}
  </span>
);

/** An operation's direction in a row of links: the sidebar's glyph in the method's column, named by its title. */
export const ActionMark: React.FC<{ action: AsyncApiOperationAction }> = ({ action }) => {
  const t = useT();
  const { glyph, label } = specOutlineActionMark(action, t);
  return (
    <span
      title={label}
      style={{ display: 'inline-block', minWidth: 14, marginInlineEnd: 6, fontFamily: MONO, fontWeight: 700 }}
      data-testid="spec-card-link-action"
    >
      {glyph}
    </span>
  );
};

export const TYPE_STYLE: React.CSSProperties = { fontFamily: MONO, fontSize: SPEC_SMALL, overflowWrap: 'anywhere' };
const PLAIN_STYLE: React.CSSProperties = { overflowWrap: 'anywhere' };

/** A declared type, in the letters of code; `plain` for a value the part says in words, set as the card's text. */
export const TypeText: React.FC<{
  parts: readonly SpecCardTypePart[];
  onReveal: Reveal;
  drawValue?: DrawValue;
  /** How a run that is an entry's key is drawn, where the text takes another key for the entry. */
  drawName?: DrawName;
  plain?: boolean;
  /** Each run is a name of a list, drawn as a mark of its own. */
  marks?: boolean;
}> = ({ parts, onReveal, drawValue, drawName, plain = false, marks = false }) => (
  <span style={plain ? PLAIN_STYLE : TYPE_STYLE}>
    {parts.map((part, index) => {
      const lead =
        part.outlineKey !== undefined ? (
          <PartLink outlineKey={part.outlineKey} onReveal={onReveal}>
            {part.text}
          </PartLink>
        ) : part.href !== undefined ? (
          // The address the document wrote beside the name: it opens apart from the app, as a description's link does.
          <Typography.Link
            href={part.href}
            target="_blank"
            rel="noreferrer"
            style={{ fontSize: 'inherit', fontFamily: 'inherit' }}
            data-testid="spec-card-web"
          >
            {part.text}
          </Typography.Link>
        ) : undefined;
      const keyed = part.keyAt !== undefined ? (drawName?.(part.keyAt, part.text) ?? null) : null;
      const run =
        keyed ??
        (part.at !== undefined && drawValue !== undefined
          ? drawValue(part.at, part.text, lead)
          : (lead ?? <span>{part.text}</span>));
      return (
        // biome-ignore lint/suspicious/noArrayIndexKey: the runs of one declared type never reorder
        <Fragment key={index}>
          {marks ? (
            <span className="oh-spec-card-mark" title={part.detail} data-testid="spec-card-mark">
              {run}
            </span>
          ) : (
            run
          )}
        </Fragment>
      );
    })}
  </span>
);

/**
 * The reusable part a card, a section or a field stands for, where the
 * document wrote a reference; drawn as the host says where the name
 * says the reference's place.
 */
export const StandsFor: React.FC<{ part: SpecCardTypePart; onReveal: Reveal; drawValue?: DrawValue }> = ({
  part,
  onReveal,
  drawValue,
}) => {
  const { token } = theme.useToken();
  return (
    <span style={{ color: token.colorTextSecondary, fontWeight: 400 }} data-testid="spec-card-ref">
      <span style={{ color: token.colorTextTertiary }}>→ </span>
      <TypeText parts={[part]} onReveal={onReveal} drawValue={drawValue} />
    </span>
  );
};

/**
 * A description as its markdown; a picture it names is a link to it. A
 * field's is set in the letters of its row.
 */
export function markdownOf(description: string, ofField = false): React.ReactNode {
  return (
    <MarkdownView className={ofField ? 'oh-markdown-inherit' : undefined}>
      {demoteImagesToLinks(description)}
    </MarkdownView>
  );
}
