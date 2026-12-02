/**
 * SpecCardView — a spec part's card as the Spec Preview window draws
 * it: a quiet line saying where the part is, its name with its marks,
 * the URL a call goes to, the description as markdown, then what the
 * document says of it under ruled headings — fields, and the parts it
 * names. A name that is a part of the same text is a link: it moves the
 * caret of the spec's tab there.
 *
 * It words what the card leaves to the view: a fixed heading takes the
 * request editor's own word for that part of a request, a group's name
 * the sidebar's. A deprecated part reads struck through, as its row
 * does.
 */

import type { MessageKey } from '@openheaders/i18n';
import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import { MarkdownView } from '@openheaders/ui/shared/markdown';
import { Tag, Typography, theme } from 'antd';
import type React from 'react';
import { METHOD_COLORS, methodTagText } from '../../sidebar/icons';
import { specOutlineGroupLabel } from '../../sidebar/spec-outline-rows';
import type {
  SpecCard,
  SpecCardField,
  SpecCardHeading,
  SpecCardHeadingLabel,
  SpecCardLink,
  SpecCardSection,
  SpecCardTypePart,
} from '../../specs/spec-card';

const HEADING_KEYS: Record<SpecCardHeadingLabel, MessageKey> = {
  authorization: 'workbench.editors.request.tab.authorization',
  pathParameters: 'workbench.editors.request.params.pathHeading',
  queryParameters: 'workbench.editors.request.params.queryHeading',
  headerParameters: 'workbench.editors.request.tab.headers',
  cookieParameters: 'workbench.editors.spec.preview.heading.cookies',
  body: 'workbench.editors.request.tab.body',
  responses: 'workbench.editors.spec.preview.heading.responses',
  operations: 'workbench.editors.spec.outline.groups.operations',
  variables: 'workbench.editors.spec.preview.heading.variables',
  usedBy: 'workbench.editors.spec.preview.heading.usedBy',
};

const MONO = "'SF Mono', 'Fira Code', monospace";
const MARK_STYLE: React.CSSProperties = { fontSize: 10, lineHeight: '16px', marginInlineEnd: 0 };
const STRUCK: React.CSSProperties = { textDecoration: 'line-through' };

function headingText(heading: SpecCardHeading, t: Translate): string {
  if (heading.kind === 'label') return t(HEADING_KEYS[heading.label]);
  if (heading.kind === 'group') return specOutlineGroupLabel(heading.outlineKey, t) ?? heading.text;
  return heading.text;
}

/** Puts the caret of the spec's tab on the part with this outline key. */
type Reveal = (outlineKey: string) => void;

/** A name that leads to its part — the app's link, reached by the keyboard too. */
const PartLink: React.FC<{ outlineKey: string; onReveal: Reveal; children: React.ReactNode }> = ({
  outlineKey,
  onReveal,
  children,
}) => (
  <Typography.Link
    role="link"
    tabIndex={0}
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
const MethodMark: React.FC<{ method: string }> = ({ method }) => (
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

const TypeText: React.FC<{ parts: readonly SpecCardTypePart[]; onReveal: Reveal }> = ({ parts, onReveal }) => (
  <span style={{ fontFamily: MONO, fontSize: 11, overflowWrap: 'anywhere' }}>
    {parts.map((part, index) =>
      part.outlineKey !== undefined ? (
        // biome-ignore lint/suspicious/noArrayIndexKey: the runs of one declared type never reorder
        <PartLink key={index} outlineKey={part.outlineKey} onReveal={onReveal}>
          {part.text}
        </PartLink>
      ) : (
        // biome-ignore lint/suspicious/noArrayIndexKey: the runs of one declared type never reorder
        <span key={index}>{part.text}</span>
      ),
    )}
  </span>
);

const FieldRow: React.FC<{ field: SpecCardField; onReveal: Reveal }> = ({ field, onReveal }) => {
  const { token } = theme.useToken();
  const t = useT();
  return (
    <div style={{ padding: '5px 0', borderBottom: `1px solid ${token.colorSplit}` }} data-testid="spec-card-field">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 }}>
        <b style={{ overflowWrap: 'anywhere', ...(field.deprecated ? STRUCK : {}) }}>{field.name}</b>
        {field.type.length > 0 && (
          <span style={{ color: token.colorTextSecondary }}>
            <TypeText parts={field.type} onReveal={onReveal} />
          </span>
        )}
        {field.facts.length > 0 && (
          <span style={{ color: token.colorTextTertiary, fontSize: 11, overflowWrap: 'anywhere' }}>
            {field.facts.join(' · ')}
          </span>
        )}
        {field.required && (
          <span style={{ color: token.colorError, fontSize: 11 }}>{t('workbench.editors.spec.preview.required')}</span>
        )}
      </div>
      {field.description !== undefined && (
        <div
          style={{ color: token.colorTextSecondary, marginTop: 1, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
        >
          {field.description}
        </div>
      )}
    </div>
  );
};

const LinkRow: React.FC<{ link: SpecCardLink; onReveal: Reveal }> = ({ link, onReveal }) => {
  const { token } = theme.useToken();
  const t = useT();
  const label = link.group !== undefined ? (specOutlineGroupLabel(link.group, t) ?? link.label) : link.label;
  const name = (
    <>
      {link.method !== undefined && <MethodMark method={link.method} />}
      {label}
    </>
  );
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, padding: '3px 0' }} data-testid="spec-card-link">
      <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        {link.outlineKey !== undefined ? (
          <PartLink outlineKey={link.outlineKey} onReveal={onReveal}>
            {name}
          </PartLink>
        ) : (
          name
        )}
      </span>
      {link.detail !== undefined && (
        <span style={{ color: token.colorTextTertiary, fontFamily: MONO, fontSize: 11, overflowWrap: 'anywhere' }}>
          {link.detail}
        </span>
      )}
    </div>
  );
};

const Section: React.FC<{ section: SpecCardSection; onReveal: Reveal }> = ({ section, onReveal }) => {
  const { token } = theme.useToken();
  const t = useT();
  const { heading } = section;
  const nothingRefers =
    section.kind === 'links' && section.links.length === 0 && heading?.kind === 'label' && heading.label === 'usedBy';
  return (
    <section style={{ marginTop: heading === null ? 10 : 14 }}>
      {heading !== null && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'baseline',
            gap: 6,
            fontWeight: 600,
            paddingBottom: 4,
            marginBottom: 2,
            borderBottom: `1px solid ${token.colorSplit}`,
          }}
          data-testid="spec-card-heading"
        >
          <span style={{ overflowWrap: 'anywhere' }}>
            {section.headingKey !== undefined ? (
              <PartLink outlineKey={section.headingKey} onReveal={onReveal}>
                {headingText(heading, t)}
              </PartLink>
            ) : (
              headingText(heading, t)
            )}
          </span>
          {section.chips.map((chip) => (
            <Tag key={chip} style={MARK_STYLE}>
              {chip}
            </Tag>
          ))}
          {section.kind === 'fields' && section.of.length > 0 && (
            <span style={{ color: token.colorTextSecondary, fontWeight: 400 }}>
              <TypeText parts={section.of} onReveal={onReveal} />
            </span>
          )}
        </div>
      )}
      {heading === null && section.kind === 'fields' && section.of.length > 0 && (
        <div style={{ color: token.colorTextSecondary, padding: '3px 0' }}>
          <TypeText parts={section.of} onReveal={onReveal} />
        </div>
      )}
      {section.kind === 'fields'
        ? section.fields.map((field) => <FieldRow key={field.name} field={field} onReveal={onReveal} />)
        : section.links.map((link) => (
            <LinkRow key={`${link.outlineKey ?? ''}\n${link.label}`} link={link} onReveal={onReveal} />
          ))}
      {nothingRefers && (
        <div style={{ color: token.colorTextTertiary, padding: '3px 0' }}>
          {t('workbench.editors.spec.preview.usedByNone')}
        </div>
      )}
    </section>
  );
};

interface SpecCardViewProps {
  card: SpecCard;
  /** The name a card with none of its own goes by: the spec's. */
  fallbackTitle: string;
  /** A name in the card that is a part of the same text moves the caret there. */
  onReveal: (outlineKey: string) => void;
}

const SpecCardView: React.FC<SpecCardViewProps> = ({ card, fallbackTitle, onReveal }) => {
  const { token } = theme.useToken();
  const t = useT();
  const crumb = (text: string, group: string | undefined) =>
    group !== undefined ? (specOutlineGroupLabel(group, t) ?? text) : text;
  const title = card.titleGroup !== undefined ? (specOutlineGroupLabel(card.titleGroup, t) ?? card.title) : card.title;
  return (
    <div style={{ fontSize: 12 }} data-testid="spec-card">
      {card.where.length > 0 && (
        <div
          style={{ color: token.colorTextTertiary, fontSize: 11, marginBottom: 4, overflowWrap: 'anywhere' }}
          data-testid="spec-card-where"
        >
          {card.where.map(({ text, group }) => crumb(text, group)).join(' › ')}
        </div>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 8 }}>
        {card.method !== undefined && (
          <span
            style={{
              fontFamily: MONO,
              fontSize: 12,
              fontWeight: 700,
              color: METHOD_COLORS[card.method] ?? token.colorText,
            }}
            data-testid="spec-card-method"
          >
            {methodTagText(card.method)}
          </span>
        )}
        <span
          style={{ fontSize: 16, fontWeight: 600, overflowWrap: 'anywhere', ...(card.deprecated ? STRUCK : {}) }}
          data-testid="spec-card-title"
        >
          {title === '' ? fallbackTitle : title}
        </span>
        {card.chip !== undefined && (
          <Tag style={MARK_STYLE} data-testid="spec-card-chip">
            {card.chip}
          </Tag>
        )}
      </div>
      {card.subtitle !== undefined && (
        <div
          style={{
            color: token.colorTextSecondary,
            fontFamily: MONO,
            fontSize: 11,
            marginTop: 2,
            overflowWrap: 'anywhere',
          }}
        >
          {card.subtitle}
        </div>
      )}
      {card.url !== undefined && (
        <div
          style={{
            fontFamily: MONO,
            fontSize: 11,
            background: token.colorFillTertiary,
            borderRadius: 4,
            padding: '5px 8px',
            margin: '6px 0',
            overflowWrap: 'anywhere',
          }}
          data-testid="spec-card-url"
        >
          {card.url}
        </div>
      )}
      {card.description !== undefined && (
        <div style={{ marginTop: 6 }}>
          <MarkdownView>{card.description}</MarkdownView>
        </div>
      )}
      {card.sections.map((section, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a card's sections are built in one fixed order
        <Section key={index} section={section} onReveal={onReveal} />
      ))}
      {card.external && (
        <div style={{ color: token.colorTextTertiary, fontSize: 11, marginTop: 12 }} data-testid="spec-card-external">
          {t('workbench.editors.spec.preview.external')}
        </div>
      )}
    </div>
  );
};

export default SpecCardView;
