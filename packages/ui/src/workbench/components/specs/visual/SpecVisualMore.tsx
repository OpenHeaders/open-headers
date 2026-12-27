/**
 * SpecVisualMore — what a spec's text lacks, behind one closed fold at
 * the end of its page: a line for each kind of part the text holds none
 * of. A line names the kind as the sidebar names its group, says in one
 * sentence what it is for, and ends with the Add that writes the first
 * part of the kind. Two formats keep a kind under one key and mean
 * another thing by it: the sentence then goes by what the Add writes. The fold's own line is the one every fold of the
 * page has (`SpecVisualFoldPress`).
 */

import { PlusOutlined } from '@ant-design/icons';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, theme } from 'antd';
import type React from 'react';
import { SPEC_SMALL } from '../../panels/spec-preview/spec-card-sizes';
import { useState } from 'react';
import { specOutlineGroupLabel } from '../../sidebar/spec-outline-rows';
import type { SpecInsertTarget } from '../spec-outline-insert';
import type { SpecPageLack } from '../spec-page';
import SpecVisualFoldPress from './SpecVisualFoldPress';

/** What a kind of part is for, by the outline key its group goes by. */
const KIND_SAYS: Record<string, MessageKey> = {
  servers: 'workbench.editors.spec.visual.lack.servers',
  tags: 'workbench.editors.spec.visual.lack.tags',
  paths: 'workbench.editors.spec.visual.lack.paths',
  security: 'workbench.editors.spec.visual.lack.security',
  channels: 'workbench.editors.spec.visual.lack.channels',
  operations: 'workbench.editors.spec.visual.lack.operations',
  'components:schemas': 'workbench.editors.spec.visual.lack.components.schemas',
  'components:messages': 'workbench.editors.spec.visual.lack.components.messages',
  'components:securitySchemes': 'workbench.editors.spec.visual.lack.components.securitySchemes',
  'components:servers': 'workbench.editors.spec.visual.lack.components.servers',
  'components:serverVariables': 'workbench.editors.spec.visual.lack.components.serverVariables',
  'components:channels': 'workbench.editors.spec.visual.lack.components.channels',
  'components:operations': 'workbench.editors.spec.visual.lack.components.operations',
  'components:replies': 'workbench.editors.spec.visual.lack.components.replies',
  'components:replyAddresses': 'workbench.editors.spec.visual.lack.components.replyAddresses',
  'components:parameters': 'workbench.editors.spec.visual.lack.components.parameters',
  'components:correlationIds': 'workbench.editors.spec.visual.lack.components.correlationIds',
  'components:operationTraits': 'workbench.editors.spec.visual.lack.components.operationTraits',
  'components:messageTraits': 'workbench.editors.spec.visual.lack.components.messageTraits',
  'components:tags': 'workbench.editors.spec.visual.lack.components.tags',
  'components:externalDocs': 'workbench.editors.spec.visual.lack.components.externalDocs',
  'components:serverBindings': 'workbench.editors.spec.visual.lack.components.serverBindings',
  'components:channelBindings': 'workbench.editors.spec.visual.lack.components.channelBindings',
  'components:operationBindings': 'workbench.editors.spec.visual.lack.components.operationBindings',
  'components:messageBindings': 'workbench.editors.spec.visual.lack.components.messageBindings',
};

/** What a kind of part is for where its group's key says another format's: by what its Add writes. */
const ADD_SAYS: Partial<Record<SpecInsertTarget['kind'], MessageKey>> = {
  asyncTag: 'workbench.editors.spec.visual.lack.asyncTags',
};

function kindSays({ outlineKey, insert }: SpecPageLack): MessageKey | undefined {
  return ADD_SAYS[insert.kind] ?? (Object.hasOwn(KIND_SAYS, outlineKey) ? KIND_SAYS[outlineKey] : undefined);
}

interface SpecVisualMoreProps {
  lacks: readonly SpecPageLack[];
  onInsert: (target: SpecInsertTarget) => void;
}

const SpecVisualMore: React.FC<SpecVisualMoreProps> = ({ lacks, onInsert }) => {
  const { token } = theme.useToken();
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <div
      style={{ marginTop: 24, border: `1px dashed ${token.colorBorder}`, borderRadius: 6 }}
      data-testid="spec-visual-more"
      data-open={open}
    >
      <SpecVisualFoldPress
        open={open}
        onToggle={() => setOpen((was) => !was)}
        title={t('workbench.editors.spec.visual.more.kinds')}
        count={lacks.length}
        note={t('workbench.editors.spec.visual.more.kindsNote')}
        padding="6px 8px"
        testId="spec-visual-more-press"
      />
      {open &&
        lacks.map((lack) => {
          const says = kindSays(lack);
          return (
            <div
              key={lack.outlineKey}
              style={{
                display: 'flex',
                alignItems: 'baseline',
                gap: 12,
                padding: '4px 8px 4px 25px',
                borderTop: `1px solid ${token.colorSplit}`,
              }}
              data-testid="spec-visual-lack"
              data-lack={lack.outlineKey}
            >
              <b style={{ flex: '0 0 170px', overflowWrap: 'anywhere' }}>
                {specOutlineGroupLabel(lack.outlineKey, t) ?? lack.text}
              </b>
              <span style={{ flex: 1, minWidth: 0, color: token.colorTextSecondary }}>
                {says !== undefined ? t(says) : null}
              </span>
              <Button
                type="link"
                size="small"
                icon={<PlusOutlined />}
                onClick={() => onInsert(lack.insert)}
                style={{ fontSize: SPEC_SMALL, padding: 0, height: 'auto' }}
                data-testid="spec-visual-lack-add"
              >
                {t('workbench.editors.spec.visual.add')}
              </Button>
            </div>
          );
        })}
    </div>
  );
};

export default SpecVisualMore;
