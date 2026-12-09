/**
 * Import-target picker — segmented switch with a contextual second
 * field that morphs based on the choice:
 *   - Current → no extra field
 *   - New     → editable name input (defaults to the export's
 *               workspace name, user can override) + a place select when
 *               more than one place can take a new workspace (defaults
 *               to the new-workspace preference; a joined Org lands the
 *               workspace on that back-end, the home Org stays local)
 *   - Pick    → workspace dropdown
 *
 * A target is offered only where the import can land: a workspace where
 * a workspace file's import is held, a place whose server lets the
 * person make a workspace. A choice with nothing behind it is greyed.
 */

import type { ExtensionWorkspace } from '@openheaders/core/types';
import type { WorkspaceExport } from '@openheaders/core/workspace-export';
import { Input, Segmented, Select, Space, Typography } from 'antd';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { pressOffered } from '@openheaders/ui/shared/permissions/press-acts';
import { useHeldActsByWorkspace } from '@openheaders/ui/shared/permissions/useHeldActsByWorkspace';
import { OrgIcon } from '@openheaders/ui/shared/workspace-org/OrgIcon';
import { useNewWorkspacePlaces } from '@openheaders/ui/shared/workspace-org/use-new-workspace-places';
import { useOrgPlace } from '@openheaders/ui/shared/workspace-org/use-org-place';

const { Text } = Typography;

export type ImportTargetSelection =
  | { mode: 'current' }
  | { mode: 'new'; name?: string; orgId?: string }
  | { mode: 'picked'; workspaceId: string };

const TargetControl: React.FC<{
  target: ImportTargetSelection;
  onChange: (t: ImportTargetSelection) => void;
  workspaces: ExtensionWorkspace[];
  activeWorkspaceId: string | null;
  envelope: WorkspaceExport;
  /** Visual size of the segmented + side fields. `'middle'` is used
   *  when the picker is the modal's primary action (secondary header
   *  strip); `'small'` is the default for in-card uses. */
  size?: 'small' | 'middle';
}> = ({ target, onChange, workspaces, activeWorkspaceId, envelope, size = 'small' }) => {
  const t = useT();
  const placeOf = useOrgPlace();
  const exportName = envelope.workspace.name;

  // Local name buffer so the user can type freely without re-render
  // churn. Kept in sync when the radio flips back to `new`.
  const [newName, setNewName] = useState<string>(target.mode === 'new' ? (target.name ?? exportName) : exportName);
  useEffect(() => {
    if (target.mode === 'new' && target.name !== undefined) setNewName(target.name);
  }, [target]);

  // Where a new workspace can be made, with the place it lands in by
  // default. With a single place there is nothing to choose and the
  // select stays hidden.
  const { places, defaultOrgId } = useNewWorkspacePlaces();
  const selectedOrgId = target.mode === 'new' ? (target.orgId ?? defaultOrgId ?? undefined) : undefined;
  const selectedOrg = places.find((d) => d.id === selectedOrgId);

  const workspaceIds = useMemo(() => workspaces.map((w) => w.id), [workspaces]);
  const heldByWorkspace = useHeldActsByWorkspace(workspaceIds);
  const takers = useMemo(
    () => workspaces.filter((w) => pressOffered(heldByWorkspace.of(w.id), 'import.workspace-file')),
    [workspaces, heldByWorkspace],
  );
  const currentTakes = takers.some((w) => w.id === activeWorkspaceId);

  const options = [
    { label: t('workbench.importExport.target.current'), value: 'current', disabled: !currentTakes },
    { label: t('workbench.importExport.target.new'), value: 'new', disabled: places.length === 0 },
    { label: t('workbench.importExport.target.pickExisting'), value: 'picked', disabled: takers.length === 0 },
  ];

  const labelFontSize = size === 'middle' ? 13 : 12;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <Text strong style={{ fontSize: labelFontSize }}>
        {t('workbench.importExport.target.importInto')}
      </Text>
      <Segmented
        size={size}
        value={target.mode}
        onChange={(v) => {
          const mode = v as ImportTargetSelection['mode'];
          if (mode === 'current') onChange({ mode: 'current' });
          else if (mode === 'new')
            onChange({ mode: 'new', name: newName, ...(defaultOrgId ? { orgId: defaultOrgId } : {}) });
          else onChange({ mode: 'picked', workspaceId: takers[0]?.id ?? '' });
        }}
        options={options}
      />
      {target.mode === 'current' && (
        // Read-only mirror of the same Select used by `picked`: shows
        // the active workspace pinned in place so the user always sees
        // *which* workspace "current" refers to. Disabled so the only
        // way to change targets is via the segmented control.
        <Select
          size={size}
          value={activeWorkspaceId ?? undefined}
          disabled
          style={{ width: 260 }}
          options={workspaces.map((w) => ({ label: w.name, value: w.id }))}
          placeholder={t('workbench.importExport.target.noActiveWorkspace')}
        />
      )}
      {target.mode === 'new' && (
        <>
          <Input
            size={size}
            value={newName}
            placeholder={exportName}
            onChange={(e) => {
              const v = e.target.value;
              setNewName(v);
              onChange({ mode: 'new', name: v, ...(selectedOrgId ? { orgId: selectedOrgId } : {}) });
            }}
            style={{ width: 260 }}
          />
          {places.length > 1 && (
            <>
              <Select
                size={size}
                value={selectedOrgId}
                onChange={(orgId) => onChange({ mode: 'new', name: newName, orgId })}
                style={{ minWidth: 180 }}
                options={places.map((descriptor) => ({
                  value: descriptor.id,
                  label: (
                    <Space size={6}>
                      <OrgIcon descriptor={descriptor} size={13} />
                      {placeOf(descriptor)}
                    </Space>
                  ),
                }))}
              />
              <Text type="secondary" style={{ fontSize: labelFontSize - 1 }}>
                {selectedOrg && !selectedOrg.isHome
                  ? t('workbench.importExport.target.landsOnOrg', { name: placeOf(selectedOrg) })
                  : t('workbench.importExport.target.staysLocal')}
              </Text>
            </>
          )}
        </>
      )}
      {target.mode === 'picked' && (
        <Select
          size={size}
          value={target.workspaceId || undefined}
          onChange={(id) => onChange({ mode: 'picked', workspaceId: id })}
          style={{ width: 260 }}
          options={takers.map((w) => ({ label: w.name, value: w.id }))}
          placeholder={t('workbench.importExport.target.selectWorkspace')}
        />
      )}
    </div>
  );
};

export default TargetControl;
