/**
 * Settings › Data › Files, "Clear all": every file the Files row lists
 * removed from the workspace through the page's files provider, after
 * the browser's own confirm.
 *
 * Each removal writes to the workspace at once, so the row is drawn only
 * where a file's removal is offered (`useFileOffers`).
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { useFiles } from '@openheaders/ui/shared/hooks/readers/useFiles';
import type React from 'react';
import { useFileOffers } from '../../../offers/FileOffersContext';
import type { SettingDef } from '../../types';
import FilesActionRow from './files-action-row';

const ClearAllFilesRow: React.FC<{ def: SettingDef }> = ({ def }) => {
  const t = useT();
  const { files, deleteFile } = useFiles();
  const { delete: mayDelete } = useFileOffers();
  if (!mayDelete) return null;

  const clearAll = async (): Promise<void> => {
    if (!window.confirm(t('workbench.settings.def.data.clearAllFiles.confirm'))) return;
    for (const file of files) await deleteFile(file.fileId);
  };

  return (
    <FilesActionRow
      def={def}
      action={t('workbench.settings.def.data.clearAllFiles.action.label')}
      danger
      onRun={() => void clearAll()}
    />
  );
};

export default ClearAllFilesRow;
