/**
 * RolesViewSwitch — the "View" choice of the Roles and permissions
 * pane: the pane's three views standing whole beside the word that says
 * what they are, the one shown marked. A press on another shows it. The
 * words are the setting's own, so the switch and a search for the
 * setting say the same.
 */

import { Segmented, theme } from 'antd';
import type React from 'react';
import { useMemo } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { resolveSettingDef } from '../../localize';
import { requireDef } from '../../registry';
import type { RolesView } from '../../schema/roles';

const STYLE: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  marginInlineStart: 'auto',
  whiteSpace: 'nowrap',
};

interface RolesViewSwitchProps {
  view: RolesView;
  onView: (view: RolesView) => void;
}

const RolesViewSwitch: React.FC<RolesViewSwitchProps> = ({ view, onView }) => {
  const { token } = theme.useToken();
  const t = useT();
  const def = useMemo(() => resolveSettingDef(requireDef('roles.view'), t), [t]);

  return (
    <span style={STYLE} data-setting-key={def.key} data-testid="roles-view" data-view={view}>
      <span style={{ color: token.colorTextTertiary, fontSize: 12 }}>{def.label}</span>
      <Segmented<RolesView>
        size="small"
        value={view}
        onChange={onView}
        aria-label={def.label}
        options={(def.enumOptions ?? []).map((option) => ({
          value: option.value,
          label: <span data-view-option={option.value}>{option.label}</span>,
        }))}
      />
    </span>
  );
};

export default RolesViewSwitch;
