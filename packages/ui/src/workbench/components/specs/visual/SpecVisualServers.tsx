/**
 * SpecVisualServers — the servers of a spec's page, in a card of the
 * page's head (`SpecVisualHeadCard`): a tab a server, in the text's
 * order — by the name it goes by, where its row says where it is
 * reached apart from its name, and by its number otherwise — and under
 * the tabs the one shown, read and written as an open
 * row's part is — its card, with what a section of it folds started
 * folded, and at its foot what it can say and does not yet. At the
 * tabs' end stands what is done with the one shown: "Show in code" and
 * Delete (`SpecVisualRowTools`). The Add that writes one more ends the
 * card's heading. A text that lists no server and takes a first has the
 * card all the same: it says so (`SpecVisualEmpty`), and its heading
 * ends with that Add.
 *
 * The server shown is the caret's, where the caret stands in one — a
 * sidebar row leads here as it leads the text — and the one last shown
 * otherwise, the first at first. A tab's press moves the caret to its
 * server, as a row's line does.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { SpecCardParts, SpecCardText } from '../../panels/spec-preview/SpecCardView';
import type { SpecCardDraws } from '../../panels/spec-preview/spec-card-draws';
import { specOutlineGroupLabel } from '../../sidebar/spec-outline-rows';
import type { SpecCardSource } from '../spec-card';
import { buildSpecRowCard, type SpecPageSection } from '../spec-page';
import { type SpecPartField, specPartFields } from '../spec-part-fields';
import { specPartUsers } from '../spec-part-users';
import SpecVisualEmpty from './SpecVisualEmpty';
import SpecVisualFields from './SpecVisualFields';
import SpecVisualHeadCard from './SpecVisualHeadCard';
import SpecVisualRowTools from './SpecVisualRowTools';

const NO_USERS: readonly string[] = [];
const NO_FIELDS: readonly SpecPartField[] = [];
const LINE_STYLE: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 8px' };

interface SpecVisualServersProps extends SpecCardDraws {
  /** The servers: a row each, and what an Add writes. */
  servers: SpecPageSection;
  /** The outline keys down to the caret's part. */
  chain: readonly string[];
  /** What the shown server's card is read from. */
  source: SpecCardSource;
  /** The Add that writes one more server; nothing where the text takes none. */
  add: React.ReactNode;
  onReveal: (outlineKey: string) => void;
  onShowCode: (outlineKey: string) => void;
  /** Takes a server out of the text; null where the text takes no edit from the page. */
  onRemove: ((outlineKey: string) => void) | null;
  /** Writes a field a server does not say yet; null where the text takes no edit from the page. */
  onField: ((field: SpecPartField) => void) | null;
}

const SpecVisualServers: React.FC<SpecVisualServersProps> = ({
  servers,
  chain,
  source,
  add,
  onReveal,
  onShowCode,
  onRemove,
  onField,
  ...draws
}) => {
  const t = useT();
  const { rows } = servers;
  const caretKey = chain.find((key) => rows.some((row) => row.outlineKey === key));
  const [last, setLast] = useState<string | null>(null);
  // The caret's server stays the one shown once the caret has left it.
  useEffect(() => {
    if (caretKey !== undefined) setLast(caretKey);
  }, [caretKey]);
  const shown = rows.find((row) => row.outlineKey === (caretKey ?? last)) ?? rows[0];
  const shownKey = shown?.outlineKey;
  const card = useMemo(
    () => (shownKey === undefined ? null : buildSpecRowCard(source, shownKey)),
    [source, shownKey],
  );
  const users = useMemo(
    () => (shownKey !== undefined && onRemove !== null ? specPartUsers(source, shownKey) : NO_USERS),
    [onRemove, source, shownKey],
  );
  const fields = useMemo(
    () => (shownKey !== undefined && onField !== null ? specPartFields(source, shownKey) : NO_FIELDS),
    [onField, source, shownKey],
  );
  const heading = specOutlineGroupLabel(servers.outlineKey, t) ?? servers.text;
  if (servers.none === true) {
    return (
      <SpecVisualHeadCard heading={heading} end={add} testId="spec-visual-servers">
        <SpecVisualEmpty outlineKey={servers.outlineKey} />
      </SpecVisualHeadCard>
    );
  }
  if (shown === undefined || shownKey === undefined) return null;
  return (
    <SpecVisualHeadCard heading={heading} outlineKey={servers.outlineKey} end={add} testId="spec-visual-servers">
      <div style={LINE_STYLE}>
        <span className="oh-spec-card-strip" data-testid="spec-visual-server-strip">
          {rows.map((row, at) => {
            const on = row.outlineKey === shownKey;
            return (
              <button
                key={row.outlineKey}
                type="button"
                aria-pressed={on}
                className={on ? 'oh-spec-card-turn oh-spec-card-turn-on' : 'oh-spec-card-turn'}
                title={row.place ?? row.name}
                onClick={() => {
                  setLast(row.outlineKey);
                  onReveal(row.outlineKey);
                }}
                data-testid="spec-visual-server-turn"
                data-server={row.outlineKey}
                data-on={on}
              >
                {row.place === undefined ? t('workbench.editors.spec.visual.server', { n: at + 1 }) : row.name}
              </button>
            );
          })}
        </span>
        <span style={{ marginInlineStart: 'auto' }}>
          <SpecVisualRowTools
            name={shown.name}
            users={users}
            onShowCode={() => onShowCode(shownKey)}
            onRename={null}
            onRemove={onRemove === null ? null : () => onRemove(shownKey)}
          />
        </span>
      </div>
      {card !== null && (
        <div data-testid="spec-visual-server" data-part-key={shownKey}>
          <SpecCardText card={card} drawText={draws.drawText} />
          <SpecCardParts card={card} onReveal={onReveal} closed {...draws} />
          {onField !== null && fields.length > 0 && <SpecVisualFields fields={fields} onField={onField} />}
        </div>
      )}
    </SpecVisualHeadCard>
  );
};

export default SpecVisualServers;
