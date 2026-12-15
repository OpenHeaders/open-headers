/**
 * The three small dialogs a row opens on one user: their password, the
 * email they sign in with, and the email their commits are written
 * under. At most one is open; the page says which, and on whom.
 */

import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { DirectoryUser } from '../use-server-directory';
import EmailFieldModal from './EmailFieldModal';
import PasswordModal from './PasswordModal';
import type { UserActions } from './use-user-actions';

export interface OpenUserField {
  field: 'password' | 'email' | 'gitEmail';
  user: DirectoryUser;
}

const UserFieldDialogs: React.FC<{
  open: OpenUserField | null;
  actions: UserActions;
  onClose: () => void;
}> = ({ open, actions, onClose }) => {
  const t = useT();
  if (open === null) return null;
  const { field, user } = open;

  if (field === 'password') {
    return <PasswordModal user={user} onClose={onClose} onSetPassword={actions.setPassword} />;
  }
  if (field === 'email') {
    return (
      <EmailFieldModal
        title={t('workbench.serverAdmin.email.setTitle', { name: user.displayName })}
        explainer={t('workbench.serverAdmin.email.explainer')}
        placeholder={t('workbench.serverAdmin.users.emailPlaceholder')}
        saveLabel={t('workbench.serverAdmin.email.setCta')}
        initialValue=""
        testIdPrefix="server-admin-email"
        onClose={onClose}
        onApply={(next) => actions.setEmail(user.userId, next)}
      />
    );
  }
  return (
    <EmailFieldModal
      title={
        user.gitEmail !== null
          ? t('workbench.serverAdmin.gitEmail.changeTitle', { name: user.displayName })
          : t('workbench.serverAdmin.gitEmail.setTitle', { name: user.displayName })
      }
      explainer={t('workbench.serverAdmin.gitEmail.explainer')}
      placeholder={t('workbench.serverAdmin.gitEmail.placeholder')}
      saveLabel={
        user.gitEmail !== null
          ? t('workbench.serverAdmin.gitEmail.changeCta')
          : t('workbench.serverAdmin.gitEmail.setCta')
      }
      removeLabel={user.gitEmail !== null ? t('workbench.serverAdmin.gitEmail.removeCta') : undefined}
      initialValue={user.gitEmail ?? ''}
      testIdPrefix="server-admin-git-email"
      onClose={onClose}
      onApply={(next) => actions.setGitEmail(user.userId, next)}
    />
  );
};

export default UserFieldDialogs;
