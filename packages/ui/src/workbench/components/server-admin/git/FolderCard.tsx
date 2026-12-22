/**
 * The folder of an open workspace. One bound to none offers the bind
 * form, its path typed in: the folder is on the server's disk, where no
 * picker of this window reaches. One whose folder holds no repository to
 * work on — git is missing or too old there — says so in place of the
 * repository's cards.
 */

import { Alert, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import GitBindForm from '../../git/GitBindForm';
import type { GitSeat } from '../../git/gestures/seat';
import { useBinding } from '../../git/gestures/use-binding';
import OpenCard from '../OpenCard';
import type { GitFolder } from './git-row';

const FolderCard: React.FC<{ seat: GitSeat; folder: GitFolder | null }> = ({ seat, folder }) => {
  const t = useT();
  const { token } = theme.useToken();
  const binding = useBinding(seat);
  const git = folder?.status?.git;

  return (
    <OpenCard title={t('workbench.settings.category.gitFolder.label')}>
      {folder === null ? (
        <GitBindForm
          call={seat.call}
          workspaceId={seat.workspaceId}
          allowFolderPicker={false}
          onBound={binding.onBound}
          onAdopted={binding.onAdopted}
          testidPrefix="git-pane"
        />
      ) : (
        <>
          <div style={{ fontFamily: token.fontFamilyCode, fontSize: 12, color: token.colorText }}>{folder.rootDir}</div>
          <p style={{ margin: '6px 0 0', color: token.colorTextSecondary }}>
            {t('workbench.settings.gitPane.boundBody')}
          </p>
          {git !== undefined && !git.available && (
            <Alert
              type="warning"
              showIcon
              style={{ marginTop: 8 }}
              title={<span style={{ fontSize: 12 }}>{t('workbench.settings.gitPane.git.missing.title')}</span>}
              description={
                <span style={{ fontSize: 11.5 }}>
                  {git.reason === 'below-floor'
                    ? t('workbench.settings.gitPane.git.belowFloor.body', { version: git.version ?? '' })
                    : t('workbench.settings.gitPane.git.missing.body')}
                </span>
              }
            />
          )}
        </>
      )}
    </OpenCard>
  );
};

export default FolderCard;
