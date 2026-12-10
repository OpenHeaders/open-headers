/**
 * How Activity says a change's kind: the chip's word, its colour and
 * the sentence under a hover.
 *
 * Highlight kinds get a warning colour; structural kinds use neutral
 * tags. The classifier keeps highlight kinds rare, so the warning shade
 * reads as intended — those are the rows a person should care about
 * most.
 */

import type { ActivityEntryKind } from '@openheaders/core/sync';
import type { MessageKey } from '@openheaders/i18n';

export interface KindMeta {
  readonly labelKey: MessageKey;
  readonly color: string;
  readonly tooltipKey: MessageKey;
}

export const KIND_META: Record<ActivityEntryKind, KindMeta> = {
  'create-entity': {
    labelKey: 'workbench.activityFeed.kind.created',
    color: 'green',
    tooltipKey: 'workbench.activityFeed.kind.createdTip',
  },
  'edit-entity': {
    labelKey: 'workbench.activityFeed.kind.edited',
    color: 'blue',
    tooltipKey: 'workbench.activityFeed.kind.editedTip',
  },
  'delete-entity': {
    labelKey: 'workbench.activityFeed.kind.deleted',
    color: 'red',
    tooltipKey: 'workbench.activityFeed.kind.deletedTip',
  },
  'supersede-local-edit': {
    labelKey: 'workbench.activityFeed.kind.superseded',
    color: 'orange',
    tooltipKey: 'workbench.activityFeed.kind.supersededTip',
  },
  'sensitive-field-rotation': {
    labelKey: 'workbench.activityFeed.kind.sensitiveRotation',
    color: 'gold',
    tooltipKey: 'workbench.activityFeed.kind.sensitiveRotationTip',
  },
  'permission-scope-expansion': {
    labelKey: 'workbench.activityFeed.kind.scopeWidened',
    color: 'volcano',
    tooltipKey: 'workbench.activityFeed.kind.scopeWidenedTip',
  },
  'agent-observe': {
    labelKey: 'workbench.activityFeed.kind.agentObserved',
    color: 'purple',
    tooltipKey: 'workbench.activityFeed.kind.agentObservedTip',
  },
  'rehome-entity': {
    labelKey: 'workbench.activityFeed.kind.rehomed',
    color: 'orange',
    tooltipKey: 'workbench.activityFeed.kind.rehomedTip',
  },
};
