/**
 * The admission form: who is admitted (a user or a service account), the
 * workspace and role the admission confers, and the two walls an
 * admission can meet — the seat limit, which an individual seat key
 * passes, and the service-account limit, which only a license lifts.
 */

import { Button, Form, Input, Segmented, Select, Typography, theme } from 'antd';
import { useEffect, useState } from 'react';
import type React from 'react';
import { FREE_SERVICE_ACCOUNT_LIMIT } from '@openheaders/core/licensing';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { noteUpgradeCtaShown, trackProductTelemetryEvent } from '../../../../shared/product-telemetry';
import type { ServerAuthMeta } from '../use-server-directory';
import { type DirectoryRole, ROLE_LABELS, ROLE_VALUES } from './directory-roles';
import type { AddUserOutcome, UserInvite } from './use-user-actions';

interface AddUserFormValues {
  displayName: string;
  email: string;
  password?: string;
  personalLicense?: string;
  workspaceId: string;
  role: DirectoryRole;
}

const AddUserForm: React.FC<{
  authMeta: ServerAuthMeta | null;
  workspaceOptions: ReadonlyArray<{ value: string; label: string }>;
  /** Whether the directory's rows follow: the form then keeps its distance from them. */
  spaced: boolean;
  onAdd: (invite: UserInvite) => Promise<AddUserOutcome>;
}> = ({ authMeta, workspaceOptions, spaced, onAdd }) => {
  const t = useT();
  const { token } = theme.useToken();
  const [addForm] = Form.useForm<AddUserFormValues>();
  const [adding, setAdding] = useState(false);
  const [seatBlocked, setSeatBlocked] = useState(false);
  // Which principal kind the add form admits — service mode drops the
  // email and seat-key fields (a service account is email-less by
  // construction and holds no seat).
  const [addKind, setAddKind] = useState<'user' | 'service'>('user');
  const [serviceBlocked, setServiceBlocked] = useState(false);

  // The seat wall's pricing pointer is the seat-gate upgrade CTA.
  useEffect(() => {
    if (seatBlocked) noteUpgradeCtaShown('seat-gate');
  }, [seatBlocked]);

  useEffect(() => {
    if (serviceBlocked) noteUpgradeCtaShown('service-gate');
  }, [serviceBlocked]);

  // The initial password rides the invite only where a password is
  // how the person will sign in (the client sign-in plan D5).
  const offersInitialPassword = addKind === 'user' && authMeta?.passwordLogin === true;

  async function handleFinish(values: AddUserFormValues): Promise<void> {
    setAdding(true);
    try {
      const outcome = await onAdd({
        kind: addKind,
        displayName: values.displayName,
        email: values.email,
        password: offersInitialPassword ? values.password : undefined,
        personalLicense: values.personalLicense,
        workspaceId: values.workspaceId,
        role: values.role,
      });
      // The seat wall is the conversion moment: reveal the redeem field
      // so the blocked admission can complete with the user's own seat.
      if (outcome === 'seat-limit-reached') setSeatBlocked(true);
      // The service cap's wall has no redeem path — the one lift is
      // the org license (decision e).
      if (outcome === 'service-limit-reached') setServiceBlocked(true);
      if (outcome !== 'added') return;
      addForm.resetFields();
      setSeatBlocked(false);
      setServiceBlocked(false);
    } finally {
      setAdding(false);
    }
  }

  return (
    <>
      {/* Which principal kind the admission mints (the
          access-foundation plan §8 F3) — service mode drops the
          email and seat-key fields entirely. */}
      <Segmented
        size="small"
        value={addKind}
        onChange={(value) => setAddKind(value === 'service' ? 'service' : 'user')}
        options={[
          { value: 'user', label: t('workbench.serverAdmin.users.kindUser') },
          { value: 'service', label: t('workbench.serverAdmin.users.kindService') },
        ]}
        style={{ marginBottom: 8 }}
        data-testid="server-admin-add-kind"
      />
      {addKind === 'service' && (
        <div style={{ fontSize: 11, color: token.colorTextTertiary, marginBottom: 8 }}>
          {t('workbench.serverAdmin.users.serviceExplainer')}
        </div>
      )}
      <Form
        form={addForm}
        layout="inline"
        onFinish={handleFinish}
        initialValues={{ displayName: '', email: '', personalLicense: '', role: 'viewer' }}
        style={{ marginBottom: spaced ? 12 : 0 }}
      >
        <Form.Item
          name="displayName"
          rules={[{ required: true, message: t('workbench.serverAdmin.users.nameRequired') }]}
          style={{ flex: 1 }}
        >
          <Input
            placeholder={
              addKind === 'service'
                ? t('workbench.serverAdmin.users.serviceNamePlaceholder')
                : t('workbench.serverAdmin.users.displayNamePlaceholder')
            }
            maxLength={64}
            data-testid="server-admin-add-name"
          />
        </Form.Item>
        {/* Every sign-in route joins on email (the client sign-in plan
            D5): a User without one can sign in by no route, so the
            form refuses to admit one. */}
        {addKind === 'user' && (
          <Form.Item
            name="email"
            rules={[
              { required: true, message: t('workbench.serverAdmin.users.emailRequired') },
              { type: 'email', message: t('workbench.serverAdmin.users.emailInvalid') },
            ]}
            style={{ flex: 1 }}
          >
            <Input
              type="email"
              placeholder={t('workbench.serverAdmin.users.emailPlaceholder')}
              maxLength={128}
              data-testid="server-admin-add-email"
            />
          </Form.Item>
        )}
        {offersInitialPassword && (
          <Form.Item
            name="password"
            rules={[{ min: 8, message: t('workbench.serverAdmin.users.passwordTooShort') }]}
            style={{ flex: 1 }}
          >
            <Input.Password
              placeholder={t('workbench.serverAdmin.users.initialPasswordPlaceholder')}
              data-testid="server-admin-add-password"
            />
          </Form.Item>
        )}
        {/* Admission confers access (the server-access plan A2): the
            invite carries at least one workspace + role, offered
            from the SERVER's projection, never the tab's mirror. */}
        <Form.Item
          name="workspaceId"
          rules={[{ required: true, message: t('workbench.serverAdmin.users.workspaceRequired') }]}
          style={{ minWidth: 160 }}
        >
          <Select
            placeholder={t('workbench.serverAdmin.grants.workspacePlaceholder')}
            options={[...workspaceOptions]}
            showSearch
            optionFilterProp="label"
            data-testid="server-admin-add-workspace"
          />
        </Form.Item>
        <Form.Item name="role" style={{ minWidth: 90 }}>
          <Select
            options={ROLE_VALUES.map((r) => ({ value: r, label: t(ROLE_LABELS[r]) }))}
            data-testid="server-admin-add-role"
          />
        </Form.Item>
        {seatBlocked && addKind === 'user' && (
          <Form.Item name="personalLicense" style={{ flex: 1, minWidth: 220 }}>
            <Input
              placeholder={t('workbench.serverAdmin.users.seatKeyPlaceholder')}
              data-testid="server-admin-personal-license"
            />
          </Form.Item>
        )}
        <Form.Item style={{ marginBottom: 0 }}>
          <Button type="primary" htmlType="submit" loading={adding} data-testid="server-admin-add-user">
            {addKind === 'service'
              ? t('workbench.serverAdmin.users.addService')
              : t('workbench.serverAdmin.users.addUser')}
          </Button>
        </Form.Item>
      </Form>
      {serviceBlocked && addKind === 'service' && (
        <div style={{ fontSize: 11, color: token.colorTextTertiary, marginBottom: 12 }}>
          {t('workbench.serverAdmin.users.serviceLimit', { limit: FREE_SERVICE_ACCOUNT_LIMIT })}{' '}
          {t('workbench.serverAdmin.users.licensesSoldAt')}{' '}
          <Typography.Link
            href="https://openheaders.com/pricing"
            target="_blank"
            onClick={() => trackProductTelemetryEvent({ name: 'upgrade_cta_clicked', surface: 'service-gate' })}
          >
            openheaders.com/pricing
          </Typography.Link>
          .
        </div>
      )}
      {seatBlocked && (
        <div style={{ fontSize: 11, color: token.colorTextTertiary, marginBottom: 12 }}>
          {t('workbench.serverAdmin.users.seatLimit')} {t('workbench.serverAdmin.users.seatsSoldAt')}{' '}
          <Typography.Link
            href="https://openheaders.com/pricing"
            target="_blank"
            onClick={() => trackProductTelemetryEvent({ name: 'upgrade_cta_clicked', surface: 'seat-gate' })}
          >
            openheaders.com/pricing
          </Typography.Link>
          .
        </div>
      )}
    </>
  );
};

export default AddUserForm;
