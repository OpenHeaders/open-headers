/**
 * What an open tab carries beyond its Save, for the person looking at
 * it — one answer a control that writes at once from inside an editor,
 * or from the breadcrumb under it, worked out once from the acts they
 * hold and handed down to the tab.
 *
 * A control that does is drawn only where its answer is yes. One that
 * shows a state — a rule's Enabled switch — stays, and can be moved only
 * where its answer is yes. Save is not here: the editor shell reads its
 * own standing.
 *
 * Each answer is one press of the table; a mock's run and a request's
 * send are the answers of the server they may run at (`mock-run-offers`,
 * `place-offers`): nothing here names an act.
 */

import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { type Press, pressOffered } from '@openheaders/ui/shared/permissions/press-acts';
import type { CollectionFamily } from '@openheaders/ui/shared/variables';
import { type MockRunOffers, serverMockRunOffersOf } from './mock-run-offers';
import { placeOffersOf } from './place-offers';

/** A rule's tab. */
export interface RuleEditorOffers {
  /** The header's Enabled switch may be flipped. */
  readonly switchOnOff: boolean;
  readonly saveAsTemplate: boolean;
  /** Restore, on a rule deleted from elsewhere. */
  readonly restore: boolean;
}

/** A rule collection's or folder's tab. */
export interface RuleContainerEditorOffers {
  /** Pause and Resume, in the header. */
  readonly pause: boolean;
}

/**
 * A request's tab. What it makes — a spec from an imported file, a new
 * workflow from a response — is answered with every other road to a
 * create, in `create-offers`.
 */
export interface RequestEditorOffers {
  /** The "⋯" menu's Convert to GraphQL request, on an HTTP request. */
  readonly convertToGraphql: boolean;
  /** Save Response, in the response's menu, on a request of any kind. */
  readonly saveResponse: boolean;
  /** A send whose socket the workspace's server opens: what that server answers the person. */
  readonly sendAtServer: boolean;
}

/** A spec's tab: the collections made from it. */
export interface SpecEditorOffers {
  /** Generate Collection, in the header and under the Collections list. */
  readonly generateCollection: boolean;
  /** Update, on a generated collection's row. */
  readonly updateCollection: boolean;
}

/** A workflow's tab. */
export interface WorkflowEditorOffers {
  /** Run. */
  readonly run: boolean;
  /** The Stop of a run that goes, and the header's way to one on its Workflow Status row. */
  readonly stop: boolean;
  /** Pause schedule and Resume schedule, in the schedule's list. */
  readonly pauseSchedule: boolean;
}

/** A live variable's tab. */
export interface LiveVariableEditorOffers {
  /** Refresh, which runs the variable's workflow. */
  readonly refresh: boolean;
  /** An override set, applied and cleared. */
  readonly override: boolean;
}

/** The Live Variables page. */
export interface LiveVariablesPageOffers {
  /** A row's Delete. */
  readonly delete: boolean;
  /** A row's Refresh, which runs the variable's workflow. */
  readonly refresh: boolean;
}

/** The Package Library. Its Save reads its own standing, as every Save does. */
export interface PackageLibraryOffers {
  readonly delete: boolean;
}

/** The breadcrumb's rename, by the kind of saved thing a tab shows. */
export interface RenameOffers {
  readonly collection: Readonly<Record<CollectionFamily, boolean>>;
  readonly folder: Readonly<Record<CollectionFamily, boolean>>;
  readonly rule: boolean;
  /** A request of any kind. */
  readonly request: boolean;
  readonly environment: boolean;
  readonly spec: boolean;
  readonly mock: boolean;
  readonly workflow: boolean;
  readonly liveVariable: boolean;
}

export interface EditorOffers {
  readonly rule: RuleEditorOffers;
  readonly ruleContainer: RuleContainerEditorOffers;
  readonly request: RequestEditorOffers;
  readonly spec: SpecEditorOffers;
  /** A mock's tab, where the mock runs at the workspace's server: what that server answers the person. */
  readonly mockAtServer: MockRunOffers;
  readonly workflow: WorkflowEditorOffers;
  readonly liveVariable: LiveVariableEditorOffers;
  readonly liveVariables: LiveVariablesPageOffers;
  readonly packageLibrary: PackageLibraryOffers;
  readonly rename: RenameOffers;
}

export function editorOffersOf(held: HeldActs): EditorOffers {
  const offered = (press: Press): boolean => pressOffered(held, press);
  return {
    rule: {
      switchOnOff: offered('rule.switch'),
      saveAsTemplate: offered('template.create'),
      restore: offered('rule.restore'),
    },
    ruleContainer: { pause: offered('rule-tree.pause') },
    request: {
      convertToGraphql: offered('request.convert-to-graphql'),
      saveResponse: offered('request-example.create'),
      sendAtServer: placeOffersOf(held).serverSend,
    },
    spec: {
      generateCollection: offered('spec.generate-collection'),
      updateCollection: offered('spec.update-collection'),
    },
    mockAtServer: serverMockRunOffersOf(held),
    workflow: {
      run: offered('workflow.run'),
      stop: offered('workflow.stop'),
      pauseSchedule: offered('workflow.pause-schedule'),
    },
    liveVariable: {
      refresh: offered('workflow.run'),
      override: offered('live-variable.override'),
    },
    liveVariables: {
      delete: offered('live-variable.delete'),
      refresh: offered('workflow.run'),
    },
    packageLibrary: { delete: offered('script-package.delete') },
    rename: {
      collection: {
        rule: offered('rule-collection.rename'),
        request: offered('request-collection.rename'),
        template: offered('template-collection.rename'),
      },
      folder: {
        rule: offered('rule-folder.rename'),
        request: offered('request-folder.rename'),
        template: offered('template-folder.rename'),
      },
      rule: offered('rule.rename'),
      request: offered('request.rename'),
      environment: offered('environment.rename'),
      spec: offered('spec.rename'),
      mock: offered('mock.rename'),
      workflow: offered('workflow.rename'),
      liveVariable: offered('live-variable.rename'),
    },
  };
}
