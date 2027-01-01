/**
 * The rows a menu offers the starter texts as — the Specs section's
 * create menu, and the versions a request's Spec tab makes a spec from.
 * Each row reads as the sidebar row it makes: the format's mark, its
 * name, and at the row's end the kind it feeds. Rows that feed one kind
 * of request stand together, the newest version first, set off from the
 * other kinds by a divider (AsyncAPI's versions twice: under WebSocket,
 * then under MQTT).
 */

import { readDeclaredSpecVersion, specFamilyOf } from '@openheaders/core/spec-version';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { MenuProps } from 'antd';
import { requestKindMeta } from '../../request-kind-menu';
import { specFormatTag } from '../sidebar/icons';
import { specFormatLabel, specFormatMark } from './spec-format-labels';
import { SPEC_STARTERS, type SpecCreateKind, type SpecStarter } from './spec-scaffold';

type MenuItems = NonNullable<MenuProps['items']>;

/** The version a starter's spec is written in: its text's own declaration. */
const versionOf = (starter: SpecStarter) => readDeclaredSpecVersion(starter.content, specFamilyOf(starter.format));

/** The starters, neighbours that feed one kind of request together, whatever their version. */
const STARTER_GROUPS = SPEC_STARTERS.reduce<SpecStarter[][]>((groups, starter) => {
  const last = groups.at(-1);
  if (last !== undefined && last[0].kind === starter.kind) last.push(starter);
  else groups.push([starter]);
  return groups;
}, []);

function menuItemsOf(
  groups: readonly SpecStarter[][],
  create: (starter: SpecStarter) => void,
  t: Translate,
): MenuItems {
  return groups.flatMap((group, at) => {
    const rows: MenuItems = group.map((starter) => {
      const label = specFormatLabel(starter.format, versionOf(starter));
      const mark = specFormatMark(starter.format, versionOf(starter));
      const feeds = requestKindMeta(starter.kind);
      return {
        key: `${label} ${starter.kind}`,
        icon: specFormatTag(mark.word, mark.version, null),
        label,
        extra: <span title={t(feeds.labelKey)}>{feeds.code}</span>,
        onClick: () => create(starter),
      };
    });
    const setOff = at > 0 && (group.length > 1 || groups[at - 1].length > 1);
    return setOff ? [{ type: 'divider', key: `before-${group[0].kind}` }, ...rows] : rows;
  });
}

/** Every starter, a row each. */
export function starterMenuItems(create: (starter: SpecStarter) => void, t: Translate): MenuItems {
  return menuItemsOf(STARTER_GROUPS, create, t);
}

/** The starters that feed one kind of request, a row each. */
export function kindStarterMenuItems(
  kind: SpecCreateKind,
  create: (starter: SpecStarter) => void,
  t: Translate,
): MenuItems {
  return menuItemsOf(
    STARTER_GROUPS.filter((group) => group[0].kind === kind),
    create,
    t,
  );
}
