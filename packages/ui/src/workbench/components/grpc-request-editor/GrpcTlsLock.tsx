/**
 * GrpcTlsLock — the lock before a gRPC address: whether the call's
 * channel is secured, and the press that turns it. A closed lock while
 * TLS is on, the lock cut by a line while it is off, both in the quiet
 * grey of the row's other marks — the state is told by the drawing.
 *
 * Under the pointer it says more than a name: what a press does, the
 * state the call is in now, and — where the page has one — a way to the
 * settings that decide how a secured channel is trusted. That press
 * closes the popover: the pointer is still over the lock when the
 * settings open.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { LockIcon, LockOffIcon } from '@openheaders/ui/shared/icons';
import { Button, Popover, Typography, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';

const { Text } = Typography;

interface GrpcTlsLockProps {
  tls: boolean;
  onToggle: () => void;
  /** Opens the settings of TLS and trust. Handed in only where the page has them: there is no link without it. */
  onOpenSettings?: () => void;
}

const GrpcTlsLock: React.FC<GrpcTlsLockProps> = ({ tls, onToggle, onOpenSettings }) => {
  const { token } = theme.useToken();
  const t = useT();
  const [open, setOpen] = useState(false);
  const press = tls ? t('workbench.editors.grpc.tls.disable') : t('workbench.editors.grpc.tls.enable');
  const Mark = tls ? LockIcon : LockOffIcon;

  return (
    <Popover
      trigger="hover"
      placement="bottomLeft"
      open={open}
      onOpenChange={setOpen}
      content={
        <div
          style={{ maxWidth: 260, display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}
          data-testid="grpc-tls-popover"
        >
          <Text strong style={{ fontSize: 13 }}>
            {press}
          </Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {tls ? t('workbench.editors.grpc.tls.secured') : t('workbench.editors.grpc.tls.plaintext')}
          </Text>
          {onOpenSettings && (
            <Button
              size="small"
              type="link"
              style={{ padding: 0, height: 'auto', fontSize: 12, marginTop: 4 }}
              onClick={() => {
                setOpen(false);
                onOpenSettings();
              }}
              data-testid="grpc-tls-settings"
            >
              {t('workbench.editors.grpc.tls.settings')}
            </Button>
          )}
        </div>
      }
    >
      <Button
        icon={<Mark style={{ color: token.colorTextSecondary }} />}
        onClick={onToggle}
        aria-label={press}
        data-testid="grpc-tls-lock"
        data-tls={tls ? 'on' : 'off'}
      />
    </Popover>
  );
};

export default GrpcTlsLock;
