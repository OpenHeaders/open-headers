/**
 * Settings' Files, the list's own buttons at the end of its label line:
 * "Upload…", "Export manifest" and "Clear all".
 *
 * Each reads or writes the workspace's files through the page's files
 * provider — on the workbench, the workspace this tab shows. An upload
 * and a removal write to the workspace at once, so each is drawn only
 * where that write is offered (`useFileOffers`); the manifest is a read,
 * drawn for everyone.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { useFiles } from '@openheaders/ui/shared/hooks/readers/useFiles';
import type { InfoPopoverSection } from '@openheaders/ui/shared/info-popover';
import { Button, Popconfirm } from 'antd';
import type React from 'react';
import { useRef } from 'react';
import { useFileOffers } from '../../../offers/FileOffersContext';
import { downloadJson } from '../../download-json';

/** What the list's `(i)` says of each button that is drawn, by the button's name. */
export function useFilesActsGlossary(): InfoPopoverSection[] {
  const t = useT();
  const offers = useFileOffers();
  const items = [
    ...(offers.upload
      ? [{ label: t('workbench.settings.fields.files.upload'), desc: t('workbench.settings.fields.files.uploadAbout') }]
      : []),
    {
      label: t('workbench.settings.fields.files.exportManifest'),
      desc: t('workbench.settings.fields.files.exportManifestAbout'),
    },
    ...(offers.delete
      ? [
          {
            label: t('workbench.settings.fields.files.clearAll'),
            desc: t('workbench.settings.fields.files.clearAllAbout'),
          },
        ]
      : []),
  ];
  return [{ heading: t('workbench.settings.row.actions'), layout: 'stacked', items }];
}

const FilesActs: React.FC = () => {
  const t = useT();
  const { files, uploadFile, deleteFile } = useFiles();
  const offers = useFileOffers();
  const picker = useRef<HTMLInputElement>(null);

  const handlePicked = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    // Emptied so the same file picked again is a change.
    event.target.value = '';
    if (file) void uploadFile(file, file.name);
  };

  const exportManifest = (): void => {
    const exportedAt = new Date().toISOString();
    downloadJson(`openheaders-files-${exportedAt.slice(0, 19).replace(/:/g, '-')}.json`, { exportedAt, files });
  };

  const clearAll = async (): Promise<void> => {
    for (const file of files) await deleteFile(file.fileId);
  };

  return (
    <>
      {offers.upload && (
        <>
          <input ref={picker} type="file" hidden onChange={handlePicked} />
          <Button onClick={() => picker.current?.click()}>{t('workbench.settings.fields.files.upload')}</Button>
        </>
      )}
      <Button onClick={exportManifest}>{t('workbench.settings.fields.files.exportManifest')}</Button>
      {offers.delete && (
        <Popconfirm
          title={t('workbench.settings.fields.files.clearAllConfirm')}
          okText={t('workbench.settings.fields.files.clearAll')}
          okButtonProps={{ danger: true }}
          cancelText={t('shared.action.cancel')}
          disabled={files.length === 0}
          onConfirm={() => void clearAll()}
        >
          <Button danger disabled={files.length === 0}>
            {t('workbench.settings.fields.files.clearAll')}
          </Button>
        </Popconfirm>
      )}
    </>
  );
};

export default FilesActs;
