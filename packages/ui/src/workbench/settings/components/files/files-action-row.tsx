/**
 * One row of Settings › Data › Files whose control is a button — drawn
 * as an action setting's row is. The three rows around the Files list
 * share it: each reads or writes the workspace's files through the
 * page's files provider, which an action's plain handler cannot reach.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button } from 'antd';
import type React from 'react';
import FieldRow from '../../fields/FieldRow';
import { resolveDescription, resolveLabel } from '../../localize';
import type { SettingDef } from '../../types';

interface FilesActionRowProps {
  def: SettingDef;
  /** The button's label. */
  action: string;
  danger?: boolean;
  onRun: () => void;
}

const FilesActionRow: React.FC<FilesActionRowProps> = ({ def, action, danger, onRun }) => {
  const t = useT();
  return (
    <FieldRow
      settingKey={def.key}
      label={resolveLabel(def, t)}
      description={resolveDescription(def, t)}
      resettable={false}
    >
      <Button danger={danger} onClick={onRun}>
        {action}
      </Button>
    </FieldRow>
  );
};

export default FilesActionRow;
