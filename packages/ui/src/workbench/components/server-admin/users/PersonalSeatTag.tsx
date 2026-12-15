import { Tag, Tooltip } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { DirectoryUser } from '../use-server-directory';

/** Provenance tag for a personal-seat admission — status derived server-side at projection time. */
const PersonalSeatTag: React.FC<{ admission: NonNullable<DirectoryUser['admission']> }> = ({ admission }) => {
  const t = useT();
  const healthy = admission.status === 'licensed' || admission.status === 'grace';
  return (
    <Tooltip
      title={
        healthy
          ? t('workbench.serverAdmin.seat.healthyTooltip', { id: admission.licenseId })
          : t('workbench.serverAdmin.seat.lapsedTooltip', { id: admission.licenseId, status: admission.status })
      }
    >
      <Tag color={healthy ? 'purple' : 'orange'} style={{ marginInlineEnd: 0 }}>
        {t('workbench.serverAdmin.seat.tag')}
        {healthy ? '' : ` · ${admission.status}`}
      </Tag>
    </Tooltip>
  );
};

export default PersonalSeatTag;
