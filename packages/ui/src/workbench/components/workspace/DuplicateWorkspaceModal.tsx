/**
 * DuplicateWorkspaceModal — the Duplicate-into window.
 *
 * Always-open dialog from the row's Duplicate button. Three controls:
 * Name (pre-filled `Copy of {source}`), target Org (Select over the
 * places that take a new workspace; default = source's Org where it is
 * one of them), and Include-vault checkbox (off by default — secrets
 * re-entered in the duplicate).
 */

import type { OrgDescriptor } from '@openheaders/core/identity';
import type { ExtensionWorkspace } from '@openheaders/core/types';
import { OrgIcon } from '@openheaders/ui/shared/workspace-org/OrgIcon';
import { useOrgPlace } from '@openheaders/ui/shared/workspace-org/use-org-place';
import { Checkbox, Form, Input, Modal, Select, Space, Typography } from 'antd';
import type React from 'react';
import { useCallback } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';

const { Text } = Typography;

export interface DuplicateFormValues {
  name: string;
  targetOrgId: string;
  includeSecrets: boolean;
}

interface DuplicateWorkspaceModalProps {
  source: ExtensionWorkspace | null;
  /** The places a new workspace can be made in. */
  places: OrgDescriptor[];
  onCancel: () => void;
  onSubmit: (values: DuplicateFormValues) => Promise<boolean>;
}

const DuplicateWorkspaceModal: React.FC<DuplicateWorkspaceModalProps> = ({ source, places, onCancel, onSubmit }) => {
  const t = useT();
  const placeOf = useOrgPlace();
  const [form] = Form.useForm<DuplicateFormValues>();

  const handleOk = useCallback(async () => {
    try {
      const values = await form.validateFields();
      const ok = await onSubmit(values);
      if (ok) {
        form.resetFields();
        onCancel();
      }
    } catch {
      // validation error — keep modal open
    }
  }, [form, onSubmit, onCancel]);

  return (
    <Modal
      open={source !== null}
      title={
        source
          ? t('workbench.workspace.duplicateTitle', { name: source.name })
          : t('workbench.workspace.duplicateTitleFallback')
      }
      okText={t('workbench.workspace.duplicateOk')}
      onCancel={() => {
        form.resetFields();
        onCancel();
      }}
      onOk={handleOk}
      destroyOnHidden
    >
      {source && (
        <Form
          form={form}
          layout="vertical"
          preserve={false}
          initialValues={{
            name: t('workbench.workspace.copyOfName', { name: source.name }),
            // The source's own Org unless it takes no new workspace (a
            // local workspace duplicated on a joined web tab, a place
            // whose server lets the person make none).
            targetOrgId: places.some((d) => d.id === source.orgId) ? source.orgId : places[0]?.id,
            includeSecrets: false,
          }}
          onFinish={handleOk}
        >
          <Form.Item
            name="name"
            label={t('workbench.workspace.nameLabel')}
            rules={[
              { required: true, message: t('workbench.workspace.nameRequired') },
              { max: 60, message: t('workbench.workspace.nameTooLong') },
            ]}
          >
            <Input autoFocus placeholder={t('workbench.workspace.copyOfPlaceholder')} />
          </Form.Item>

          <Form.Item name="targetOrgId" label={t('workbench.workspace.intoOrg')} rules={[{ required: true }]}>
            <Select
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
          </Form.Item>

          <Form.Item name="includeSecrets" valuePropName="checked" style={{ marginBottom: 4 }}>
            <Checkbox>{t('workbench.workspace.includeSecrets')}</Checkbox>
          </Form.Item>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {t('workbench.workspace.includeSecretsHint')}
          </Text>
        </Form>
      )}
    </Modal>
  );
};

export default DuplicateWorkspaceModal;
