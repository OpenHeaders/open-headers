/**
 * The ledger's own line for a new token: a label, the user it binds to,
 * Generate, and the way in to pairing — with one sentence on what each
 * of the two does. The bind select appears once the directory has
 * active users, so the solo tier sees no change.
 */

import { Button, Form, Input, Select, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { BindableUser } from './use-token-ledger';

interface MintValues {
  label: string;
  userId?: string;
}

const MintTokenForm: React.FC<{
  bindableUsers: readonly BindableUser[];
  /** Whether rows follow the form, which then keeps its distance from them. */
  spaced: boolean;
  /** Makes the token; answers whether it was made, so the form empties itself. */
  onMint: (input: { label?: string; userId?: string }) => Promise<boolean>;
  onPair: () => void;
  onUsersOpen: () => void;
}> = ({ bindableUsers, spaced, onMint, onPair, onUsersOpen }) => {
  const { token: themeToken } = theme.useToken();
  const t = useT();
  const [mintForm] = Form.useForm<MintValues>();
  const [minting, setMinting] = useState(false);

  async function handleMint(values: MintValues): Promise<void> {
    setMinting(true);
    try {
      const made = await onMint({ label: values.label?.trim() || undefined, userId: values.userId || undefined });
      if (made) mintForm.resetFields();
    } finally {
      setMinting(false);
    }
  }

  return (
    <>
      <Form
        form={mintForm}
        layout="inline"
        onFinish={handleMint}
        initialValues={{ label: '' }}
        style={{ marginBottom: spaced ? 12 : 0 }}
      >
        <Form.Item name="label" style={{ flex: 1, marginRight: 8 }}>
          <Input
            placeholder={t('workbench.settings.backendTokens.labelPlaceholder')}
            maxLength={64}
            data-testid="backend-tokens-mint-label"
          />
        </Form.Item>
        {bindableUsers.length > 0 && (
          <Form.Item name="userId" style={{ minWidth: 180, marginRight: 8 }}>
            <Select
              placeholder={t('workbench.settings.backendTokens.bindUserPlaceholder')}
              allowClear
              showSearch
              optionFilterProp="label"
              options={bindableUsers.map((u) => ({ value: u.userId, label: u.displayName }))}
              onOpenChange={(open) => {
                if (open) onUsersOpen();
              }}
            />
          </Form.Item>
        )}
        <Form.Item style={{ marginBottom: 0 }}>
          <Button type="primary" htmlType="submit" loading={minting} data-testid="backend-tokens-mint">
            {t('workbench.settings.backendTokens.generate')}
          </Button>
        </Form.Item>
        <Form.Item style={{ marginBottom: 0, marginLeft: 8 }}>
          <Button onClick={onPair}>{t('workbench.settings.backendTokens.pairDevice')}</Button>
        </Form.Item>
      </Form>
      <div style={{ fontSize: 11, color: themeToken.colorTextTertiary, marginBottom: spaced ? 12 : 0 }}>
        {t('workbench.settings.backendTokens.explainer.intro')}{' '}
        <strong>{t('workbench.settings.backendTokens.generate')}</strong>{' '}
        {t('workbench.settings.backendTokens.explainer.generateText')}{' '}
        <strong>{t('workbench.settings.backendTokens.pairDevice')}</strong>{' '}
        {t('workbench.settings.backendTokens.explainer.pairText')}
      </div>
    </>
  );
};

export default MintTokenForm;
