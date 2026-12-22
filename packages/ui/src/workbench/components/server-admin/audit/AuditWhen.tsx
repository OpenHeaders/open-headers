/**
 * When a line was written, to the second and on a 24-hour clock: every
 * line's moment has the same width, so a column of them reads as one.
 */

import { theme } from 'antd';
import type React from 'react';
import { getDateTimeFormat } from '@openheaders/i18n';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import { MONO } from './audit-type';

const MOMENT: Intl.DateTimeFormatOptions = {
  month: 'short',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
};

const AuditWhen: React.FC<{ occurredAt: string }> = ({ occurredAt }) => {
  const { token } = theme.useToken();
  const { locale } = useLocale();
  return (
    <span style={{ fontFamily: MONO, fontSize: 12, color: token.colorTextSecondary }}>
      {getDateTimeFormat(locale, MOMENT).format(new Date(occurredAt))}
    </span>
  );
};

export default AuditWhen;
