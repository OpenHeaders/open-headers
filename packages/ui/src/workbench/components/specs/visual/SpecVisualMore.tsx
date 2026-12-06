/**
 * SpecVisualMore — what a spec's text lacks, behind one closed fold at
 * the end of its page: a line for each kind of part the text holds none
 * of. A line names the kind as the sidebar names its group, says in one
 * sentence what it is for, and ends with the Add that writes the first
 * part of the kind.
 */

import { CaretDownOutlined, CaretRightOutlined, PlusOutlined } from '@ant-design/icons';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { specOutlineGroupLabel } from '../../sidebar/spec-outline-rows';
import type { SpecInsertTarget } from '../spec-outline-insert';
import type { SpecPageLack } from '../spec-page';

/** What a kind of part is for, by the outline key its group goes by. */
const KIND_SAYS: Record<string, MessageKey> = {
  servers: 'workbench.editors.spec.visual.lack.servers',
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

interface SpecVisualMoreProps {
  lacks: readonly SpecPageLack[];
  onInsert: (target: SpecInsertTarget) => void;
}

const SpecVisualMore: React.FC<SpecVisualMoreProps> = ({ lacks, onInsert }) => {
  const { token } = theme.useToken();
  const t = useT();
  const [open, setOpen] = useState(false);
  const Caret = open ? CaretDownOutlined : CaretRightOutlined;
  return (
    <div
      style={{ marginTop: 24, border: `1px dashed ${token.colorBorder}`, borderRadius: 6 }}
      data-testid="spec-visual-more"
      data-open={open}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((was) => !was)}
        style={{
          display: 'flex',
          alignItems: 'baseline',
          gap: 8,
          width: '100%',
          padding: '6px 8px',
          border: 0,
          background: 'none',
          font: 'inherit',
          color: 'inherit',
          textAlign: 'start',
          cursor: 'pointer',
        }}
        data-testid="spec-visual-more-press"
      >
        <Caret style={{ fontSize: 9, color: token.colorTextTertiary }} />
        <b>{t('workbench.editors.spec.visual.more.kinds')}</b>
        <span style={{ color: token.colorTextTertiary }}>{lacks.length}</span>
        <span style={{ color: token.colorTextTertiary, fontSize: 11 }}>
          {t('workbench.editors.spec.visual.more.kindsNote')}
        </span>
      </button>
      {open &&
        lacks.map((lack) => (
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
              {Object.hasOwn(KIND_SAYS, lack.outlineKey) ? t(KIND_SAYS[lack.outlineKey]) : null}
            </span>
            <Button
              type="link"
              size="small"
              icon={<PlusOutlined />}
              onClick={() => onInsert(lack.insert)}
              style={{ fontSize: 11, padding: 0, height: 'auto' }}
              data-testid="spec-visual-lack-add"
            >
              {t('workbench.editors.spec.visual.add')}
            </Button>
          </div>
        ))}
    </div>
  );
};

export default SpecVisualMore;
