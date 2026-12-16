/**
 * "Who is it for?" as a list: the people, the service accounts and
 * nobody, each with what a device of theirs may do, and a search over
 * them. Once one is picked the list folds to their line, and "Change"
 * opens it again. A form field — it takes and gives its value as any
 * input does.
 */

import { SearchOutlined, WarningOutlined } from '@ant-design/icons';
import { Avatar, Input, Typography, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import PersonAvatar from '../PersonAvatar';
import { type DeviceOwners, NOBODY, type OwnerOption, ownerOf, ownersMatching } from './device-owner';
import OwnerLine from './OwnerLine';

/** About four lines, then the list scrolls: a directory is as long as its server's. */
const LIST_HEIGHT = 208;

const OwnerPicker: React.FC<{
  owners: DeviceOwners;
  value?: string;
  onChange?: (owner: string) => void;
  label: string;
  testId: string;
}> = ({ owners, value, onChange, label, testId }) => {
  const t = useT();
  const { token } = theme.useToken();
  const [changing, setChanging] = useState(false);
  const [query, setQuery] = useState('');

  function pick(owner: string): void {
    setChanging(false);
    setQuery('');
    onChange?.(owner);
  }

  const lineOf = (option: OwnerOption, service: boolean): React.ReactNode => (
    <OwnerLine
      avatar={<PersonAvatar userId={option.userId} name={option.name} size={32} service={service} />}
      name={option.name}
      under={service || option.email === null ? t('workbench.serverAdmin.users.signsInWithToken') : option.email}
      access={option.access}
    />
  );
  const nobodyLine = (trailing?: React.ReactNode): React.ReactNode => (
    <OwnerLine
      avatar={
        <Avatar
          size={32}
          icon={<WarningOutlined />}
          style={{ flex: 'none', background: token.colorFillSecondary, color: token.colorTextSecondary }}
        />
      }
      name={t('workbench.serverAdmin.devices.new.ownerNobody')}
      under={t('workbench.serverAdmin.devices.new.ownerNobodyUnder')}
      trailing={trailing}
    />
  );

  if (value !== undefined && !changing) {
    const picked = ownerOf(owners, value);
    const change = (
      <Typography.Link
        style={{ fontSize: 12, flex: 'none' }}
        onClick={() => setChanging(true)}
        data-testid={`${testId}-change`}
      >
        {t('workbench.serverAdmin.devices.new.ownerChange')}
      </Typography.Link>
    );
    return (
      <div className="oh-owner-picked" data-testid={`${testId}-picked`}>
        {value === NOBODY || picked === null ? (
          nobodyLine(change)
        ) : (
          <>
            {lineOf(picked, owners.services.includes(picked))}
            {change}
          </>
        )}
      </div>
    );
  }

  const shown = ownersMatching(owners, query);
  const row = (owner: string, line: React.ReactNode): React.ReactNode => (
    // biome-ignore lint/a11y/useSemanticElements: a line holds a mark, two lines of text and a tag, which a radio input cannot
    <div
      key={owner}
      role="radio"
      aria-checked={value === owner}
      tabIndex={0}
      className="oh-owner-row"
      onClick={() => pick(owner)}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        pick(owner);
      }}
      data-testid={`${testId}-option-${owner}`}
    >
      {line}
      <span className="oh-owner-row-dot" aria-hidden />
    </div>
  );
  const group = (title: string): React.ReactNode => (
    <div style={{ padding: '8px 12px 2px', fontSize: 12, lineHeight: '18px', color: token.colorTextTertiary }}>
      {title}
    </div>
  );

  return (
    <div
      style={{ border: `1px solid ${token.colorBorder}`, borderRadius: token.borderRadiusLG, overflow: 'hidden' }}
      data-testid={testId}
    >
      <Input
        variant="borderless"
        prefix={<SearchOutlined style={{ color: token.colorTextQuaternary }} />}
        placeholder={t('workbench.serverAdmin.devices.new.ownerSearch')}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        style={{ borderBottom: `1px solid ${token.colorBorderSecondary}`, borderRadius: 0, padding: '6px 12px' }}
        data-testid={`${testId}-search`}
      />
      <div role="radiogroup" aria-label={label} style={{ maxHeight: LIST_HEIGHT, overflowY: 'auto' }}>
        {shown.people.length > 0 && group(t('workbench.serverAdmin.devices.new.ownerPeople'))}
        {shown.people.map((option) => row(option.userId, lineOf(option, false)))}
        {shown.services.length > 0 && group(t('workbench.serverAdmin.devices.new.ownerServices'))}
        {shown.services.map((option) => row(option.userId, lineOf(option, true)))}
        {query.trim() === '' && (
          <>
            {group(t('workbench.serverAdmin.devices.new.ownerNobodyGroup'))}
            {row(NOBODY, nobodyLine())}
          </>
        )}
        {query.trim() !== '' && shown.people.length === 0 && shown.services.length === 0 && (
          <div style={{ padding: '12px', fontSize: 12, color: token.colorTextTertiary }} data-testid={`${testId}-none`}>
            {t('workbench.serverAdmin.devices.new.ownerNoMatch')}
          </div>
        )}
      </div>
    </div>
  );
};

export default OwnerPicker;
