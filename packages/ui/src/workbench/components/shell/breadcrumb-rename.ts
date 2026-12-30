/**
 * The breadcrumb's name — whether it may be edited on a tab.
 *
 * A new tab's name is the draft's own: it stays in the tab until Save,
 * so anyone may edit it. A saved thing's name is written at once, so it
 * is editable only where that thing's rename is offered; elsewhere the
 * breadcrumb draws it as plain text. Any other tab has no name to edit.
 */

import { containerTabFamily } from '../../hooks/tab-openers/container-tab';
import type { RenameOffers } from '../../offers/editor-offers';
import type { WorkbenchTab } from '../../types';
import { isUnsavedRequestTab } from '../../unsaved-request';

/** A collection's or folder's tab takes the answer of its own tree. */
export function breadcrumbRenameOffered(tab: WorkbenchTab, offers: RenameOffers): boolean {
  if (isUnsavedRequestTab(tab)) return true;
  switch (tab.mode) {
    case 'request-create':
    case 'rule-create':
    case 'live-workflow-create':
      return true;
    case 'collection-overview':
      return offers.collection[containerTabFamily(tab.id)];
    case 'folder-overview':
      return offers.folder[containerTabFamily(tab.id)];
    case 'edit':
      return offers.rule;
    case 'request-edit':
    case 'grpc-edit':
    case 'websocket-edit':
    case 'mqtt-edit':
    case 'graphql-edit':
      return offers.request;
    case 'env-edit':
      return offers.environment;
    case 'spec-edit':
      return offers.spec;
    case 'mock-edit':
      return offers.mock;
    case 'live-workflow-edit':
      return offers.workflow;
    case 'live-variable-edit':
      return offers.liveVariable;
    default:
      return false;
  }
}
