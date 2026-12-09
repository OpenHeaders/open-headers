/**
 * Settings › Data › Files, "Export manifest": the list the Files row
 * shows — each file's name, hash, size and type, no bytes — downloaded
 * as JSON. A read, drawn for everyone.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { useFiles } from '@openheaders/ui/shared/hooks/readers/useFiles';
import type React from 'react';
import { downloadJson } from '../../download-json';
import type { SettingDef } from '../../types';
import FilesActionRow from './files-action-row';

const ExportFilesManifestRow: React.FC<{ def: SettingDef }> = ({ def }) => {
  const t = useT();
  const { files } = useFiles();

  const exportManifest = (): void => {
    const exportedAt = new Date().toISOString();
    downloadJson(`openheaders-files-${exportedAt.slice(0, 19).replace(/:/g, '-')}.json`, { exportedAt, files });
  };

  return (
    <FilesActionRow
      def={def}
      action={t('workbench.settings.def.data.exportFilesManifest.action.label')}
      onRun={exportManifest}
    />
  );
};

export default ExportFilesManifestRow;
