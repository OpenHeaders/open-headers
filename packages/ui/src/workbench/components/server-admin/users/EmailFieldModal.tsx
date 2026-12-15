import { Button, Input, Modal } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';

/**
 * One email-shaped value behind a modal — the shape the identity email
 * (the client sign-in plan D5's repair) and the git-author override
 * both take: a title naming the user, an explainer, the input, a save,
 * and for a clearable value the remove action. The caller decides what
 * the value means and which channel it rides.
 */
const EmailFieldModal: React.FC<{
  title: string;
  explainer: string;
  placeholder: string;
  saveLabel: string;
  removeLabel?: string;
  initialValue: string;
  testIdPrefix: string;
  onClose: () => void;
  onApply: (next: string | null) => Promise<void>;
}> = ({ title, explainer, placeholder, saveLabel, removeLabel, initialValue, testIdPrefix, onClose, onApply }) => {
  const t = useT();
  const [value, setValue] = useState(initialValue);
  const [busy, setBusy] = useState(false);

  async function apply(next: string | null): Promise<void> {
    setBusy(true);
    try {
      await onApply(next);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      title={title}
      onCancel={onClose}
      footer={[
        <Button key="cancel" onClick={onClose} disabled={busy}>
          {t('workbench.serverAdmin.cancel')}
        </Button>,
        <Button
          key="save"
          type="primary"
          loading={busy}
          disabled={value.trim() === ''}
          onClick={() => void apply(value.trim())}
          data-testid={`${testIdPrefix}-save`}
        >
          {saveLabel}
        </Button>,
      ]}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span style={{ fontSize: 12 }}>{explainer}</span>
        <Input
          type="email"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onPressEnter={() => {
            if (value.trim() !== '' && !busy) void apply(value.trim());
          }}
          placeholder={placeholder}
          maxLength={128}
          data-testid={`${testIdPrefix}-input`}
        />
        {removeLabel !== undefined && (
          <Button
            danger
            size="small"
            style={{ alignSelf: 'flex-start' }}
            disabled={busy}
            onClick={() => void apply(null)}
          >
            {removeLabel}
          </Button>
        )}
      </div>
    </Modal>
  );
};

export default EmailFieldModal;
