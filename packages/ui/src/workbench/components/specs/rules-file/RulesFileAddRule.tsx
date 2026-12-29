/**
 * "Add rule" in the row above the rules' text — a press that opens on
 * the examples the text takes as it stands (`rules-file-add`), each
 * written under `rules` at its pick. With none to list it stands greyed.
 */

import { DownOutlined, PlusOutlined } from '@ant-design/icons';
import type { MessageKey } from '@openheaders/i18n';
import { Button, Dropdown } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { RulesFileAdd } from './rules-file-add';

const LABELS: Record<RulesFileAdd, MessageKey> = {
  off: 'workbench.editors.spec.rulesFile.add.off',
  grade: 'workbench.editors.spec.rulesFile.add.grade',
  'own-rule': 'workbench.editors.spec.rulesFile.add.ownRule',
};

interface RulesFileAddRuleProps {
  /** The choices the text takes as it stands, in the order they are listed. */
  adds: readonly RulesFileAdd[];
  onAdd: (add: RulesFileAdd) => void;
}

const RulesFileAddRule: React.FC<RulesFileAddRuleProps> = ({ adds, onAdd }) => {
  const t = useT();
  const none = adds.length === 0;
  return (
    <Dropdown
      trigger={['click']}
      placement="bottomLeft"
      disabled={none}
      menu={{
        items: adds.map((add) => ({ key: add, label: t(LABELS[add]), onClick: () => onAdd(add) })),
      }}
    >
      <Button size="small" type="text" icon={<PlusOutlined />} disabled={none} data-testid="rules-file-add">
        {t('workbench.editors.spec.rulesFile.add.label')}
        <DownOutlined style={{ fontSize: 9 }} />
      </Button>
    </Dropdown>
  );
};

export default RulesFileAddRule;
