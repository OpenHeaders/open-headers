/**
 * The frame every Generate Collection dialog stands in, whatever the
 * spec's format: the dialog with Cancel and Generate, its body
 * scrolling inside it so the buttons stay in view, the hint that the
 * saved document is read, and the two columns — a format's fields on
 * the left, the collection it will make on the right, the second under
 * the first where both do not fit.
 */

import { ImportOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Modal, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';

interface GenerateCollectionFrameProps {
  open: boolean;
  /** The editor buffer has unsaved changes — generation reads the saved document. */
  editorDirty: boolean;
  busy: boolean;
  canGenerate: boolean;
  onCancel: () => void;
  onGenerate: () => void;
  children: React.ReactNode;
}

export function GenerateCollectionFrame({
  open,
  editorDirty,
  busy,
  canGenerate,
  onCancel,
  onGenerate,
  children,
}: GenerateCollectionFrameProps) {
  const t = useT();
  return (
    <Modal
      open={open}
      title={
        <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: 0.5 }}>
          {t('workbench.editors.spec.generate.modalTitle')}
        </span>
      }
      onCancel={onCancel}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button onClick={onCancel} size="small" disabled={busy}>
            {t('shared.action.cancel')}
          </Button>
          <Tooltip title={canGenerate ? undefined : t('workbench.editors.spec.generate.nameRequired')}>
            <span>
              <Button
                type="primary"
                size="small"
                icon={<ImportOutlined />}
                onClick={onGenerate}
                disabled={!canGenerate}
                loading={busy}
                data-testid="spec-generate-confirm"
              >
                {t('workbench.editors.spec.generate.action')}
              </Button>
            </span>
          </Tooltip>
        </div>
      }
      width={760}
      destroyOnHidden
      styles={{ body: { maxHeight: '65vh', overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'none' } }}
    >
      {editorDirty && (
        <Alert
          type="info"
          showIcon
          title={t('workbench.editors.spec.generate.dirtyHint')}
          style={{ marginBottom: 12 }}
        />
      )}
      {children}
    </Modal>
  );
}

interface GenerateColumnsProps {
  fields: React.ReactNode;
  tree: React.ReactNode;
}

export function GenerateColumns({ fields, tree }: GenerateColumnsProps) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
      <div style={{ flex: '1 1 320px', minWidth: 0 }}>{fields}</div>
      <div style={{ flex: '1 1 280px', minWidth: 0 }}>{tree}</div>
    </div>
  );
}

interface GenerateNameFieldProps {
  value: string;
  onChange: (value: string) => void;
  onPressEnter: () => void;
}

/** The collection's name — the first field of every format's dialog. */
export function GenerateNameField({ value, onChange, onPressEnter }: GenerateNameFieldProps) {
  const { token } = theme.useToken();
  const t = useT();
  return (
    <div style={{ padding: '0 0 7px', borderBottom: `1px solid ${token.colorSplit}` }}>
      <Typography.Text strong style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
        {t('workbench.editors.spec.generate.field.name')}
      </Typography.Text>
      <Input
        size="small"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onPressEnter={onPressEnter}
        placeholder={t('workbench.editors.spec.generate.namePlaceholder')}
        style={{ fontSize: 12 }}
        data-testid="spec-generate-name"
      />
    </div>
  );
}
