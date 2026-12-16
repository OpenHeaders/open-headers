/**
 * The admission dialog: who is admitted (a user or a service account),
 * the workspace and role the admission confers, and the two walls an
 * admission can meet — the seat limit, which an individual seat key
 * passes, and the service-account limit, which only a license lifts.
 * It closes on an admission that landed, and stays on one that did not.
 */

import { Button, Form, Input, Modal, Segmented, Select, Typography, theme } from 'antd';
import { useEffect, useState } from 'react';
import type React from 'react';
import { FREE_SERVICE_ACCOUNT_LIMIT } from '@openheaders/core/licensing';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { noteUpgradeCtaShown, trackProductTelemetryEvent } from '../../../../shared/product-telemetry';
import type { ServerAuthMeta, ServerWorkspace } from '../use-server-directory';
import { WORKSPACE_OPTION_SEARCH, workspaceOptionsOf } from '../workspace-options';
import { type DirectoryRole, ROLE_LABELS, ROLE_VALUES } from './directory-roles';
import type { AddUserOutcome, UserInvite } from './use-user-actions';

interface AddUserValues {
  displayName: string;
  email: string;
  password?: string;
  personalLicense?: string;
  workspaceId: string;
  role: DirectoryRole;
}

const FIELD = { marginBottom: 12 };

const PricingLine: React.FC<{ says: string; surface: 'seat-gate' | 'service-gate' }> = ({ says, surface }) => {
  const { token } = theme.useToken();
  return (
    <div style={{ fontSize: 12, color: token.colorTextTertiary, marginBottom: 12 }}>
      {says}{' '}
      <Typography.Link
        href="https://openheaders.com/pricing"
        target="_blank"
        style={{ fontSize: 12 }}
        onClick={() => trackProductTelemetryEvent({ name: 'upgrade_cta_clicked', surface })}
      >
        openheaders.com/pricing
      </Typography.Link>
      .
    </div>
  );
};

const AddUserDialog: React.FC<{
  open: boolean;
  authMeta: ServerAuthMeta | null;
  workspaces: readonly ServerWorkspace[];
  onAdd: (invite: UserInvite) => Promise<AddUserOutcome>;
  onClose: () => void;
}> = ({ open, authMeta, workspaces, onAdd, onClose }) => {
  const t = useT();
  const { token } = theme.useToken();
  const [form] = Form.useForm<AddUserValues>();
  const [adding, setAdding] = useState(false);
  // Which principal kind the dialog admits — service mode drops the
  // email and seat-key fields (a service account is email-less by
  // construction and holds no seat).
  const [kind, setKind] = useState<'user' | 'service'>('user');
  const [seatBlocked, setSeatBlocked] = useState(false);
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
  const offersInitialPassword = kind === 'user' && authMeta?.passwordLogin === true;

  function close(): void {
    form.resetFields();
    setKind('user');
    setSeatBlocked(false);
    setServiceBlocked(false);
    onClose();
  }

  async function handleFinish(values: AddUserValues): Promise<void> {
    setAdding(true);
    try {
      const outcome = await onAdd({
        kind,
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
      if (outcome === 'added') close();
    } finally {
      setAdding(false);
    }
  }

  return (
    <Modal
      open={open}
      title={t('workbench.serverAdmin.users.addUser')}
      width={460}
      onCancel={close}
      footer={[
        <Button key="cancel" onClick={close} disabled={adding}>
          {t('workbench.serverAdmin.cancel')}
        </Button>,
        <Button
          key="add"
          type="primary"
          loading={adding}
          onClick={() => form.submit()}
          data-testid="server-admin-add-user"
        >
          {kind === 'service'
            ? t('workbench.serverAdmin.users.addService')
            : t('workbench.serverAdmin.users.addUser')}
        </Button>,
      ]}
    >
      {/* Which principal kind the admission mints (the access-foundation plan §8 F3). */}
      <Segmented
        block
        value={kind}
        onChange={(value) => setKind(value === 'service' ? 'service' : 'user')}
        options={[
          { value: 'user', label: t('workbench.serverAdmin.users.kindUser') },
          { value: 'service', label: t('workbench.serverAdmin.users.kindService') },
        ]}
        style={{ margin: '4px 0 14px' }}
        data-testid="server-admin-add-kind"
      />
      {kind === 'service' && (
        <div style={{ fontSize: 12, color: token.colorTextTertiary, marginBottom: 12 }}>
          {t('workbench.serverAdmin.users.serviceExplainer')}
        </div>
      )}
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={handleFinish}
        initialValues={{ displayName: '', email: '', personalLicense: '', role: 'viewer' }}
      >
        <Form.Item
          name="displayName"
          label={t('workbench.serverAdmin.users.nameLabel')}
          rules={[{ required: true, message: t('workbench.serverAdmin.users.nameRequired') }]}
          style={FIELD}
        >
          <Input
            placeholder={kind === 'service' ? t('workbench.serverAdmin.users.serviceNamePlaceholder') : undefined}
            maxLength={64}
            data-testid="server-admin-add-name"
          />
        </Form.Item>
        {/* Every sign-in route joins on email (the client sign-in plan
            D5): a User without one can sign in by no route, so the
            dialog refuses to admit one. */}
        {kind === 'user' && (
          <Form.Item
            name="email"
            label={t('workbench.serverAdmin.users.emailPlaceholder')}
            extra={t('workbench.serverAdmin.users.emailHint')}
            rules={[
              { required: true, message: t('workbench.serverAdmin.users.emailRequired') },
              { type: 'email', message: t('workbench.serverAdmin.users.emailInvalid') },
            ]}
            style={FIELD}
          >
            <Input type="email" maxLength={128} data-testid="server-admin-add-email" />
          </Form.Item>
        )}
        {offersInitialPassword && (
          <Form.Item
            name="password"
            label={t('workbench.serverAdmin.users.initialPasswordPlaceholder')}
            rules={[{ min: 8, message: t('workbench.serverAdmin.users.passwordTooShort') }]}
            style={FIELD}
          >
            <Input.Password data-testid="server-admin-add-password" />
          </Form.Item>
        )}
        {/* Admission confers access (the server-access plan A2): the
            invite carries at least one workspace + role, offered
            from the SERVER's projection, never the tab's mirror. */}
        <Form.Item
          label={t('workbench.serverAdmin.users.columnAccess')}
          extra={kind === 'user' ? t('workbench.serverAdmin.users.accessHint') : undefined}
          style={FIELD}
        >
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
            <Form.Item
              name="workspaceId"
              rules={[{ required: true, message: t('workbench.serverAdmin.users.workspaceRequired') }]}
              style={{ flex: 1, minWidth: 0, marginBottom: 0 }}
            >
              <Select
                placeholder={t('workbench.serverAdmin.grants.workspacePlaceholder')}
                options={workspaceOptionsOf(workspaces)}
                showSearch
                optionFilterProp={WORKSPACE_OPTION_SEARCH}
                data-testid="server-admin-add-workspace"
              />
            </Form.Item>
            <Form.Item name="role" style={{ width: 110, marginBottom: 0 }}>
              <Select
                options={ROLE_VALUES.map((r) => ({ value: r, label: t(ROLE_LABELS[r]) }))}
                data-testid="server-admin-add-role"
              />
            </Form.Item>
          </div>
        </Form.Item>
        {seatBlocked && kind === 'user' && (
          <Form.Item name="personalLicense" style={FIELD}>
            <Input
              placeholder={t('workbench.serverAdmin.users.seatKeyPlaceholder')}
              data-testid="server-admin-personal-license"
            />
          </Form.Item>
        )}
      </Form>
      {seatBlocked && (
        <PricingLine
          says={`${t('workbench.serverAdmin.users.seatLimit')} ${t('workbench.serverAdmin.users.seatsSoldAt')}`}
          surface="seat-gate"
        />
      )}
      {serviceBlocked && kind === 'service' && (
        <PricingLine
          says={`${t('workbench.serverAdmin.users.serviceLimit', { limit: FREE_SERVICE_ACCOUNT_LIMIT })} ${t(
            'workbench.serverAdmin.users.licensesSoldAt',
          )}`}
          surface="service-gate"
        />
      )}
    </Modal>
  );
};

export default AddUserDialog;
