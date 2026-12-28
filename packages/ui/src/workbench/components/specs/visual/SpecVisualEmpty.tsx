/**
 * SpecVisualEmpty — what a section or a group of a spec's page says
 * where the text holds no part of its kind: one quiet sentence, in the
 * place its rows would stand. The Add that writes the first is its
 * head's. A kind is known by the outline key its group goes by; a kind
 * of reusable part says what the section of the same name says.
 */

import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import './spec-visual.css';

/** That the text holds none, by the kind's own name. */
const KIND_SAYS: Record<string, MessageKey> = {
  servers: 'workbench.editors.spec.visual.empty.servers',
  tags: 'workbench.editors.spec.visual.empty.tags',
  paths: 'workbench.editors.spec.visual.empty.paths',
  security: 'workbench.editors.spec.visual.empty.security',
  channels: 'workbench.editors.spec.visual.empty.channels',
  operations: 'workbench.editors.spec.visual.empty.operations',
  schemas: 'workbench.editors.spec.visual.empty.schemas',
  messages: 'workbench.editors.spec.visual.empty.messages',
  securitySchemes: 'workbench.editors.spec.visual.empty.securitySchemes',
  serverVariables: 'workbench.editors.spec.visual.empty.serverVariables',
  replies: 'workbench.editors.spec.visual.empty.replies',
  replyAddresses: 'workbench.editors.spec.visual.empty.replyAddresses',
  parameters: 'workbench.editors.spec.visual.empty.parameters',
  correlationIds: 'workbench.editors.spec.visual.empty.correlationIds',
  operationTraits: 'workbench.editors.spec.visual.empty.operationTraits',
  messageTraits: 'workbench.editors.spec.visual.empty.messageTraits',
  externalDocs: 'workbench.editors.spec.visual.empty.externalDocs',
  serverBindings: 'workbench.editors.spec.visual.empty.serverBindings',
  channelBindings: 'workbench.editors.spec.visual.empty.channelBindings',
  operationBindings: 'workbench.editors.spec.visual.empty.operationBindings',
  messageBindings: 'workbench.editors.spec.visual.empty.messageBindings',
};

/** The kind's own name: what follows the section a group of reusable parts is keyed under. */
function kindOf(outlineKey: string): string {
  return outlineKey.slice(outlineKey.indexOf(':') + 1);
}

interface SpecVisualEmptyProps {
  /** The outline key the section or the group goes by. */
  outlineKey: string;
  /** It stands under a group's heading, close to it. */
  close?: boolean;
}

const SpecVisualEmpty: React.FC<SpecVisualEmptyProps> = ({ outlineKey, close = false }) => {
  const t = useT();
  const kind = kindOf(outlineKey);
  if (!Object.hasOwn(KIND_SAYS, kind)) return null;
  return (
    <div
      className={close ? 'oh-spec-visual-empty oh-spec-visual-empty-close' : 'oh-spec-visual-empty'}
      data-testid="spec-visual-empty"
      data-kind={outlineKey}
    >
      {t(KIND_SAYS[kind])}
    </div>
  );
};

export default SpecVisualEmpty;
