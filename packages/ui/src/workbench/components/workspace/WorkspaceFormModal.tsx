/**
 * WorkspaceFormModal — the window that makes a workspace or edits one:
 * its colour and icon, its name, its description.
 */

import type { ExtensionWorkspace } from '@openheaders/core/types';
import { Form, Input, Modal } from 'antd';
import type React from 'react';
import { useCallback } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import WorkspaceIdentityPicker from './WorkspaceIdentityPicker';
import { DEFAULT_WORKSPACE_ICON } from './workspace-colors';

export interface WorkspaceFormValues {
  name: string;
  description?: string;
  color?: string;
  icon?: string;
}

interface WorkspaceFormModalProps {
  open: boolean;
  title: string;
  okText: string;
  initial?: ExtensionWorkspace;
  onCancel: () => void;
  onSubmit: (values: WorkspaceFormValues) => Promise<boolean>;
}

const WorkspaceFormModal: React.FC<WorkspaceFormModalProps> = ({
  open,
  title,
  okText,
  initial,
  onCancel,
  onSubmit,
}) => {
  const t = useT();
  const [form] = Form.useForm<WorkspaceFormValues>();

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
      open={open}
      title={title}
      okText={okText}
      onCancel={() => {
        form.resetFields();
        onCancel();
      }}
      onOk={handleOk}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        preserve={false}
        initialValues={
          initial
            ? {
                name: initial.name,
                description: initial.description,
                color: initial.color ?? 'neutral',
                // Preserve the absence of an icon (color-only mode)
                // on edit — only new workspaces inherit the default
                // icon.
                icon: initial.icon,
              }
            : { color: 'neutral', icon: DEFAULT_WORKSPACE_ICON }
        }
      >
        {/* Single prefix picker — user picks either a color (square)
            or a color + icon (tinted icon). Never both. The form
            keeps `icon` and `color` as separate fields so the backend
            patch contract stays unchanged. */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginBottom: 16 }}>
          <Form.Item label={t('workbench.workspace.prefixLabel')} style={{ marginBottom: 0 }} shouldUpdate>
            {({ getFieldValue, setFieldsValue }) => (
              <WorkspaceIdentityPicker
                value={{
                  icon: getFieldValue('icon') as string | undefined,
                  color: (getFieldValue('color') as string | undefined) ?? 'neutral',
                }}
                onChange={(next) => setFieldsValue(next)}
              />
            )}
          </Form.Item>
          <Form.Item
            name="name"
            label={t('workbench.workspace.nameLabel')}
            rules={[
              { required: true, message: t('workbench.workspace.nameRequired') },
              { max: 60, message: t('workbench.workspace.nameTooLong') },
            ]}
            style={{ flex: 1, marginBottom: 0 }}
          >
            <Input autoFocus placeholder={t('workbench.workspace.namePlaceholder')} />
          </Form.Item>
        </div>

        {/* Hidden fields — the picker writes both through setFieldsValue. */}
        <Form.Item name="icon" hidden>
          <Input />
        </Form.Item>
        <Form.Item name="color" hidden>
          <Input />
        </Form.Item>

        <Form.Item name="description" label={t('workbench.workspace.descriptionLabel')}>
          <Input.TextArea rows={2} maxLength={240} />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default WorkspaceFormModal;
