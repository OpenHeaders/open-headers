/**
 * The face of a row of the Rules tree. A rule's: its type's glyph in the
 * tone of its state, the one word that says the state (paused, draft,
 * unresolved, off) with the dirty dot, the hover switch, and the row's
 * own writes where they are offered. A container's and an empty block's
 * are `rule-container-face.ts`.
 */

import { CheckCircleOutlined, StopOutlined } from '@ant-design/icons';
import { RULE_ENTITY_TYPE } from '@openheaders/core/sync';
import { isRuleComplete } from '@openheaders/core/utils';
import { buildRuleIcon } from '../../../shared/rule-icon';
import { exportNodeFields } from '../../export-fields';
import { composeBadge, iconEl } from '../../icons';
import { offeredRowWrites } from '../../offered-row';
import type { TreeNode } from '../../types';
import { placeOf } from '../row-place';
import { ruleContainerFace, ruleEmptyFace } from './rule-container-face';
import type { RulesRow } from './rule-rows';
import type { RulesFaceContext } from './rules-context';

const QUIET = 'var(--ant-color-text-tertiary, #999)';

export function rulesFace(row: RulesRow, ctx: RulesFaceContext): TreeNode | null {
  const facts = row.of;
  if (facts.type === 'empty') return ruleEmptyFace(row, ctx);
  if (facts.type !== 'rule') return ruleContainerFace(row, facts, ctx);

  const { act, t } = ctx;
  const { uid, rule } = facts;
  const name = row.label;
  const complete = rule ? isRuleComplete(rule) : true;
  const isUnresolved = complete && facts.unresolvable;
  const isActive = facts.enabled && complete && !facts.paused && !isUnresolved;

  let textBadge: { label: string; color: string } | null = null;
  if (facts.paused) {
    textBadge = { label: t('workbench.sidebar.badge.paused'), color: 'var(--ant-color-warning, #faad14)' };
  } else if (!complete) {
    textBadge = { label: t('workbench.sidebar.badge.draft'), color: QUIET };
  } else if (isUnresolved) {
    textBadge = { label: t('workbench.sidebar.badge.unresolved'), color: 'var(--ant-color-error, #ff4d4f)' };
  } else if (!facts.enabled) {
    textBadge = { label: t('workbench.sidebar.badge.off'), color: QUIET };
  }

  return {
    ...placeOf(row),
    icon: buildRuleIcon({ ruleType: facts.ruleType, rule, isActive, paused: facts.paused }),
    badge: composeBadge(textBadge, facts.dirty ? ctx.dirtyTone : null, undefined, t),
    canAddChild: false,
    // The row's "Off" badge says the state to everyone; the control
    // that changes it is offered only to who may.
    ...(ctx.offers.rule.switchOnOff
      ? {
          hoverActions: [
            facts.enabled
              ? {
                  icon: iconEl(StopOutlined, QUIET, 11),
                  tooltip: t('workbench.sidebar.rule.disable'),
                  onClick: () => act.handleToggleRule(uid, false),
                }
              : {
                  icon: iconEl(CheckCircleOutlined, QUIET, 11),
                  tooltip: t('workbench.sidebar.rule.enable'),
                  onClick: () => act.handleToggleRule(uid, true),
                },
          ],
        }
      : {}),
    onOpen: () => act.onSelectRule(uid),
    // A rule whose record has not reached the page yet has no name to edit.
    ...offeredRowWrites(
      { rename: ctx.offers.rule.rename && rule !== undefined, remove: ctx.offers.rule.remove },
      {
        onRename: async (next: string) => {
          void act.updateLocalRule(uid, { name: next });
        },
        onDelete: () =>
          act.confirmDelete(name, () => {
            act.onDeleteRule?.(uid);
          }),
      },
    ),
    // Awareness identity for the rule leaf — TreeNodeRow wraps the
    // inline-rename input with `<EntityField path="name">` when present,
    // so renaming a rule from the sidebar publishes presence on the same
    // path the editor and the breadcrumb consume.
    awareness: { entityType: RULE_ENTITY_TYPE, entityId: uid },
    ...exportNodeFields({ kind: 'rule', uid, name }, act.onExportEntity),
  };
}
