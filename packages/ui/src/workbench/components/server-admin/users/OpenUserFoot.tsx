/**
 * The foot of an open row: when the record was added and last seen —
 * and, for a deactivated one, when it was deactivated, said first — with
 * the one action that ends an active record at the far end.
 */

import { Button, Popconfirm, theme } from 'antd';
import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import { formatDayTime } from '../section-chrome';
import type { DirectoryUser } from '../use-server-directory';
import { CONFIRM_LOOK } from '../OpenCard';
import { isDeactivated, isServiceAccount, sentenceCase } from './user-facts';
import { useUsersModel } from './UsersModel';

const OpenUserFoot: React.FC<{ user: DirectoryUser }> = ({ user }) => {
  const { t, locale } = useLocale();
  const { actions } = useUsersModel();
  const { token } = theme.useToken();
  const deactivated = isDeactivated(user);

  const facts = [
    ...(deactivated
      ? [t('workbench.serverAdmin.users.deactivatedOn', { date: formatDayTime(locale, user.deactivatedAt) })]
      : []),
    t('workbench.serverAdmin.users.addedOn', { date: formatDayTime(locale, user.createdAt) }),
    // An older server's projection has no last-seen field: nothing is said rather than guessed.
    ...(user.lastSeenAt === undefined
      ? []
      : [
          user.lastSeenAt === null
            ? t(
                isServiceAccount(user)
                  ? 'workbench.serverAdmin.users.neverSeenService'
                  : 'workbench.serverAdmin.users.neverSeen',
              )
            : t('workbench.serverAdmin.users.lastSeenOn', { date: formatDayTime(locale, user.lastSeenAt) }),
        ]),
  ];

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 24, marginTop: 10, padding: '0 2px' }}>
      <span style={{ flex: 1, minWidth: 0, fontSize: 12, color: token.colorTextTertiary }}>
        {sentenceCase(facts.join(' · '), locale)}
      </span>
      {!deactivated && (
        <Popconfirm
          title={t('workbench.serverAdmin.deactivate.title')}
          description={t('workbench.serverAdmin.deactivate.description')}
          okText={t('workbench.serverAdmin.deactivate.cta')}
          cancelText={t('workbench.serverAdmin.cancel')}
          okButtonProps={{ danger: true }}
          styles={CONFIRM_LOOK}
          placement="topRight"
          onConfirm={() => void actions.deactivate(user.userId)}
        >
          <Button danger size="small" data-testid={`server-admin-deactivate-${user.userId}`}>
            {t('workbench.serverAdmin.deactivate.cta')}
          </Button>
        </Popconfirm>
      )}
    </div>
  );
};

export default OpenUserFoot;
