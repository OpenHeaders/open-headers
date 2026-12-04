/**
 * What a row of each thing carries, for the person looking at it — one
 * answer a control that writes, worked out once from the acts they hold
 * and handed down to the builders. A builder gives a row a control only
 * where its answer is yes, so the keys and the drag that follow the row
 * follow the answer too.
 *
 * Each answer is one press of the table: nothing here names an act.
 * What writes nothing — a row's own tab, Export, Copy as, a collection's
 * variables — is not asked about: it stays for everyone.
 */

import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { type Press, pressOffered } from '@openheaders/ui/shared/permissions/press-acts';

/** A rules collection or folder. */
export interface RuleContainerOffers {
  readonly addRule: boolean;
  readonly addFolder: boolean;
  readonly rename: boolean;
  readonly remove: boolean;
  /** Pause, Unpause and the two resets of a pause override. */
  readonly pause: boolean;
}

/** A templates collection or folder. */
export interface TemplateContainerOffers {
  readonly addFolder: boolean;
  readonly rename: boolean;
  readonly remove: boolean;
}

/** An API Requests collection or folder. */
export interface RequestContainerOffers {
  /** A request of any kind, made at once inside the container. */
  readonly addRequest: boolean;
  readonly addFolder: boolean;
  readonly rename: boolean;
  readonly remove: boolean;
  /** A new workflow over the container's requests: a road to a workflow's new tab. */
  readonly createWorkflow: boolean;
}

export interface RowOffers {
  readonly rules: {
    readonly collection: RuleContainerOffers;
    readonly folder: RuleContainerOffers;
    readonly rule: {
      readonly rename: boolean;
      readonly remove: boolean;
      /** The row's Enable / Disable. */
      readonly switchOnOff: boolean;
    };
    /** Drag, and the keys that move a row. */
    readonly move: boolean;
  };
  readonly templates: {
    readonly collection: TemplateContainerOffers;
    readonly folder: TemplateContainerOffers;
    readonly template: { readonly rename: boolean; readonly remove: boolean };
    /** A system template's one behaviour: a new rule made from it. */
    readonly ruleFromSystemTemplate: boolean;
    readonly move: boolean;
  };
  readonly requests: {
    readonly collection: RequestContainerOffers;
    readonly folder: RequestContainerOffers;
    readonly request: {
      readonly rename: boolean;
      readonly remove: boolean;
      readonly convertToGraphql: boolean;
    };
    readonly example: { readonly rename: boolean; readonly duplicate: boolean; readonly remove: boolean };
    readonly move: boolean;
  };
  readonly specs: {
    readonly spec: { readonly rename: boolean; readonly remove: boolean };
    readonly file: { readonly rename: boolean; readonly makeRoot: boolean; readonly remove: boolean };
    /** The workspace's rules file: the one row that is always there. */
    readonly rulesFile: { readonly remove: boolean };
  };
  readonly mocks: { readonly rename: boolean; readonly duplicate: boolean; readonly remove: boolean };
  readonly environments: { readonly rename: boolean; readonly remove: boolean };
  readonly workflows: { readonly rename: boolean; readonly remove: boolean };
}

export function rowOffersOf(held: HeldActs): RowOffers {
  const offered = (press: Press): boolean => pressOffered(held, press);
  return {
    rules: {
      collection: {
        addRule: offered('rule.create'),
        addFolder: offered('rule-folder.create'),
        rename: offered('rule-collection.rename'),
        remove: offered('rule-collection.delete'),
        pause: offered('rule-tree.pause'),
      },
      folder: {
        addRule: offered('rule.create'),
        addFolder: offered('rule-folder.create'),
        rename: offered('rule-folder.rename'),
        remove: offered('rule-folder.delete'),
        pause: offered('rule-tree.pause'),
      },
      rule: {
        rename: offered('rule.rename'),
        remove: offered('rule.delete'),
        switchOnOff: offered('rule.switch'),
      },
      move: offered('rule-tree.move'),
    },
    templates: {
      collection: {
        addFolder: offered('template-folder.create'),
        rename: offered('template-collection.rename'),
        remove: offered('template-collection.delete'),
      },
      folder: {
        addFolder: offered('template-folder.create'),
        rename: offered('template-folder.rename'),
        remove: offered('template-folder.delete'),
      },
      template: { rename: offered('template.rename'), remove: offered('template.delete') },
      ruleFromSystemTemplate: offered('rule.create'),
      move: offered('template-tree.move'),
    },
    requests: {
      collection: {
        addRequest: offered('request.create'),
        addFolder: offered('request-folder.create'),
        rename: offered('request-collection.rename'),
        remove: offered('request-collection.delete'),
        createWorkflow: offered('workflow.create'),
      },
      folder: {
        addRequest: offered('request.create'),
        addFolder: offered('request-folder.create'),
        rename: offered('request-folder.rename'),
        remove: offered('request-folder.delete'),
        createWorkflow: offered('workflow.create'),
      },
      request: {
        rename: offered('request.rename'),
        remove: offered('request.delete'),
        convertToGraphql: offered('request.convert-to-graphql'),
      },
      example: {
        rename: offered('request-example.rename'),
        duplicate: offered('request-example.duplicate'),
        remove: offered('request-example.delete'),
      },
      move: offered('request-tree.move'),
    },
    specs: {
      spec: { rename: offered('spec.rename'), remove: offered('spec.delete') },
      file: {
        rename: offered('spec-file.rename'),
        makeRoot: offered('spec-file.make-root'),
        remove: offered('spec-file.delete'),
      },
      rulesFile: { remove: offered('spec-rules.delete') },
    },
    mocks: {
      rename: offered('mock.rename'),
      duplicate: offered('mock.duplicate'),
      remove: offered('mock.delete'),
    },
    environments: { rename: offered('environment.rename'), remove: offered('environment.delete') },
    workflows: { rename: offered('workflow.rename'), remove: offered('workflow.delete') },
  };
}
