/**
 * RolesByRoleCards — the Roles and permissions pane's "By role" view: a
 * card a role, a line a thing, the line saying in words what the role
 * does with the thing. Where a role holds every act of the one before,
 * its card says only what it adds, under a sentence naming that role. A
 * card of the reader's own carries a faint wash and a "Your role" tag.
 *
 * `linkLine` adds a last card, "Anyone with the link". It is no role of
 * the table: it has that one line of its own.
 */

import type { MessageKey } from '@openheaders/i18n';
import { theme } from 'antd';
import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import RoleTag from './RoleTag';
import { useRoleWash } from './role-look';
import type { RoleCard } from './roles-by-role';
import { verbList } from './verb-list';

const ROLE_CARD = { flex: '1 1 260px', minWidth: 0, boxSizing: 'border-box' } as const;
const LINK_CARD = { flex: '0 1 210px', minWidth: 0, boxSizing: 'border-box' } as const;
const TITLE = { display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 } as const;
const NO_SENTENCE = { height: 6 } as const;

interface RolesByRoleCardsProps {
  cards: readonly RoleCard[];
  /** The ids of the roles the reader holds. */
  mine: ReadonlySet<string>;
  /** The one line of the "Anyone with the link" card; without it the card is absent. */
  linkLine?: MessageKey;
  testId: string;
}

const RolesByRoleCards: React.FC<RolesByRoleCardsProps> = ({ cards, mine, linkLine, testId }) => {
  const { token } = theme.useToken();
  const { t, locale } = useLocale();
  const wash = useRoleWash();
  const card = {
    padding: '10px 12px',
    background: token.colorBgContainer,
    border: `1px solid ${token.colorBorderSecondary}`,
    borderRadius: 10,
  } as const;

  return (
    <div
      data-testid={testId}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'flex-start',
        gap: 12,
        maxWidth: linkLine !== undefined ? 1040 : 700,
        fontSize: 13,
        color: token.colorText,
      }}
    >
      {cards.map((role) => (
        <section
          key={role.id}
          className="settings-card"
          data-role={role.id}
          data-mine={mine.has(role.id) || undefined}
          style={{
            ...card,
            ...ROLE_CARD,
            backgroundImage: mine.has(role.id) ? `linear-gradient(${wash}, ${wash})` : undefined,
          }}
        >
          <h4 style={{ ...TITLE, margin: 0, fontSize: 13 }}>
            {t(role.nameKey)}
            {mine.has(role.id) && <RoleTag>{t('workbench.settings.rolesPane.yourRoleTag')}</RoleTag>}
          </h4>
          {role.buildsOnKey === null ? (
            <div style={NO_SENTENCE} />
          ) : (
            <p data-builds-on style={{ margin: '2px 0 6px', fontSize: 12, color: token.colorTextSecondary }}>
              {t(role.buildsOnKey)}
            </p>
          )}
          <dl style={{ display: 'grid', gridTemplateColumns: '104px minmax(0, 1fr)', gap: '3px 8px', margin: 0 }}>
            {role.lines.map((line) => (
              <div key={line.thing} data-thing={line.thing} style={{ display: 'contents' }}>
                <dt style={{ fontWeight: 400 }}>{t(line.nameKey)}</dt>
                <dd style={{ margin: 0, color: token.colorTextSecondary }}>
                  {verbList(
                    line.verbs.map((verb) => t(verb)),
                    locale,
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      {linkLine !== undefined && (
        <section className="settings-card" data-role="link" style={{ ...card, ...LINK_CARD }}>
          <h4 style={{ ...TITLE, margin: 0, fontSize: 13 }}>{t('workbench.settings.rolesPane.anyoneWithLink')}</h4>
          <div style={NO_SENTENCE} />
          <div style={{ color: token.colorTextSecondary }}>{t(linkLine)}</div>
        </section>
      )}
    </div>
  );
};

export default RolesByRoleCards;
