/**
 * Settings › Data › Files, "Upload…": a file picked from the device and
 * added to the workspace's files through the page's files provider — on
 * the workbench, the workspace this tab shows.
 *
 * The upload writes to the workspace at once, so the row is drawn only
 * where that write is offered (`useFileOffers`).
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { useFiles } from '@openheaders/ui/shared/hooks/readers/useFiles';
import type React from 'react';
import { useRef } from 'react';
import { useFileOffers } from '../../../offers/FileOffersContext';
import type { SettingDef } from '../../types';
import FilesActionRow from './files-action-row';

const UploadFileRow: React.FC<{ def: SettingDef }> = ({ def }) => {
  const t = useT();
  const { uploadFile } = useFiles();
  const { upload: mayUpload } = useFileOffers();
  const picker = useRef<HTMLInputElement>(null);
  if (!mayUpload) return null;

  const handlePicked = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    // Emptied so the same file picked again is a change.
    event.target.value = '';
    if (file) void uploadFile(file, file.name);
  };

  return (
    <>
      <input ref={picker} type="file" hidden onChange={handlePicked} />
      <FilesActionRow
        def={def}
        action={t('workbench.settings.def.data.uploadFile.action.label')}
        onRun={() => picker.current?.click()}
      />
    </>
  );
};

export default UploadFileRow;
