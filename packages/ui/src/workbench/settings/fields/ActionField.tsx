/**
 * ActionField — a row whose control is its buttons, side by side in the
 * order the setting lists them.
 *
 * An act that carries a question asks it in the app's small confirm
 * over its own button, and runs on the yes. What an act says of its
 * outcome is the page's passing message. A row of several acts lists
 * each in its `(i)`, by the button's name.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type { InfoPopoverSection } from '@openheaders/ui/shared/info-popover';
import { App, Button, Popconfirm } from 'antd';
import type React from 'react';
import type { ResolvedActionSpec, ResolvedSettingDef } from '../types';
import FieldRow from './FieldRow';

interface ActionFieldProps {
  def: ResolvedSettingDef;
}

const ActionButton: React.FC<{ action: ResolvedActionSpec }> = ({ action }) => {
  const t = useT();
  const { message } = App.useApp();

  const run = (): void => {
    void action.run((outcome) => void message[outcome.kind](outcome.text));
  };

  if (action.confirm === undefined) {
    return (
      <Button danger={action.danger} onClick={run}>
        {action.label}
      </Button>
    );
  }
  return (
    <Popconfirm
      title={action.confirm}
      okText={action.label}
      okButtonProps={{ danger: action.danger }}
      cancelText={t('shared.action.cancel')}
      onConfirm={run}
    >
      <Button danger={action.danger}>{action.label}</Button>
    </Popconfirm>
  );
};

/** The row's acts as its `(i)` lists them: each one that says what it does, by its button's name. */
function actsGlossary(actions: readonly ResolvedActionSpec[], heading: string): InfoPopoverSection[] | undefined {
  const items = actions.flatMap((action) =>
    action.description !== undefined ? [{ label: action.label, desc: action.description }] : [],
  );
  return items.length > 0 ? [{ heading, layout: 'stacked', items }] : undefined;
}

const ActionField: React.FC<ActionFieldProps> = ({ def }) => {
  const t = useT();
  const actions = def.actions ?? [];
  return (
    <FieldRow
      settingKey={def.key}
      label={def.label}
      description={def.description}
      experimental={def.experimental}
      requiresConnection={def.requiresConnection}
      resettable={false}
      infoSections={actsGlossary(actions, t('workbench.settings.row.actions'))}
    >
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
        {actions.map((action) => (
          <ActionButton key={action.label} action={action} />
        ))}
      </div>
    </FieldRow>
  );
};

export default ActionField;
