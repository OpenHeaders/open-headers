/**
 * What may be made, for the person looking at the workbench — one answer
 * a kind of thing, shared by every road to a create: the sidebars' "+",
 * the tab strip's, the empty editor, the command palette, the shortcuts
 * and the openers themselves.
 *
 * A create either writes at once or opens a new tab whose Save writes.
 * Both are asked the same press: a road to a tab with no Save is not
 * offered. One draft is everyone's — a request's, of any kind, opened
 * with no place named: it is sent without being saved, so its road is
 * not asked about at all.
 *
 * Each answer is one press of the table: nothing here names an act.
 */

import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { type Press, pressOffered } from '@openheaders/ui/shared/permissions/press-acts';

export interface CreateOffers {
  readonly ruleCollection: boolean;
  /** A rule: made at once inside a collection or folder, or by a new rule tab's Save. */
  readonly rule: boolean;
  /** A folder, made at once inside a rule collection or folder. */
  readonly ruleFolder: boolean;
  readonly templateCollection: boolean;
  readonly requestCollection: boolean;
  /** A request made at once inside a collection or folder, of any kind. */
  readonly request: boolean;
  /** A folder, made at once inside a request collection or folder. */
  readonly requestFolder: boolean;
  readonly sampleCollection: boolean;
  readonly spec: boolean;
  readonly mock: boolean;
  readonly environment: boolean;
  readonly workflow: boolean;
  readonly liveVariable: boolean;
  /** A script package: the Package Library's New opens the page's own draft, which its Save writes. */
  readonly scriptPackage: boolean;
  /**
   * An import's door. It leads to either landing — the page's own or a
   * workspace file's — and a workspace file's asks every act the page's
   * own does, so its press is the one asked.
   */
  readonly importDoor: boolean;
}

export function createOffersOf(held: HeldActs): CreateOffers {
  const offered = (press: Press): boolean => pressOffered(held, press);
  return {
    ruleCollection: offered('rule-collection.create'),
    rule: offered('rule.create'),
    ruleFolder: offered('rule-folder.create'),
    templateCollection: offered('template-collection.create'),
    requestCollection: offered('request-collection.create'),
    request: offered('request.create'),
    requestFolder: offered('request-folder.create'),
    sampleCollection: offered('sample-collection.add'),
    spec: offered('spec.create'),
    mock: offered('mock.create'),
    environment: offered('environment.create'),
    workflow: offered('workflow.create'),
    liveVariable: offered('live-variable.create'),
    scriptPackage: offered('script-package.create'),
    importDoor: offered('import.workspace-file'),
  };
}
