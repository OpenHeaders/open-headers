/** A line of a Git card: what a control is for, with its note behind an (i), and the control at the far end. */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { InfoTrigger } from '@openheaders/ui/shared/info-popover';

const CardLine: React.FC<{ label: string; note?: string; children: React.ReactNode }> = ({ label, note, children }) => {
  const t = useT();
  const { token } = theme.useToken();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 32 }}>
      <span
        style={{
          flex: 1,
          minWidth: 0,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          whiteSpace: 'nowrap',
          color: token.colorTextSecondary,
        }}
      >
        {label}
        {note !== undefined && (
          <InfoTrigger
            content={{ title: label, summary: note }}
            ariaLabel={t('workbench.settings.row.aboutAria', { label })}
          />
        )}
      </span>
      {children}
    </div>
  );
};

export default CardLine;
