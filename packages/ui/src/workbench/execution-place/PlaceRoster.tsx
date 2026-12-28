/**
 * The roster of places a send may run at, as the place picker lists it:
 * a title over one row a place — its mark, its name as the product says
 * it and, for the server, the server's own name — the picked row marked.
 * A row that cannot run the send is disabled and says why at its end,
 * with the way to make it available. With `onPick` a row that can run
 * the send is picked by a press; without it the roster is only read (a
 * still of the picker).
 */

import type { ExecutionPlaceRole } from '@openheaders/core/execution-place';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Radio, Typography } from 'antd';
import type React from 'react';
import { useId } from 'react';
import { executionPlaceRosterLabel } from './execution-place-copy';
import { PlaceMark } from './PlaceMark';

const { Text } = Typography;

export interface PlaceRosterRow {
  readonly role: ExecutionPlaceRole;
  readonly available: boolean;
  /** Why the row cannot be picked, and the way to make it pickable: said at the row's end. */
  readonly reason?: React.ReactNode;
}

export interface PlaceRosterProps {
  title: string;
  rows: readonly PlaceRosterRow[];
  /** The row the send resolved to, or the chosen one it cannot honour. */
  selected: ExecutionPlaceRole | undefined;
  /** The server's own name, said beside its row. */
  serverName: string | null;
  onPick?: (role: ExecutionPlaceRole) => void;
}

export const PlaceRoster: React.FC<PlaceRosterProps> = ({ title, rows, selected, serverName, onPick }) => {
  const t = useT();
  // Its rows are one group of its own: two rosters on a page — a picker and a still, two stills — never share a pick.
  const group = useId();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <Text type="secondary" style={{ fontSize: 11 }}>
        {title}
      </Text>
      <Radio.Group
        name={group}
        value={selected}
        onChange={(event) => {
          const picked = rows.find((row) => row.role === event.target.value && row.available);
          if (picked !== undefined) onPick?.(picked.role);
        }}
        style={{ display: 'flex', flexDirection: 'column', gap: 2 }}
      >
        {rows.map((row) => (
          <Radio
            key={row.role}
            value={row.role}
            disabled={!row.available}
            className="rules-settings-row oh-place-row"
            data-testid="execution-place-option"
            data-role={row.role}
            data-available={row.available ? 'true' : 'false'}
            style={{ fontSize: 12 }}
          >
            <PlaceMark place={row.role} size={13} />
            <span data-testid="execution-place-option-label" style={{ whiteSpace: 'nowrap' }}>
              {executionPlaceRosterLabel(row.role, t)}
            </span>
            {row.role === 'workspace-server' && serverName != null && (
              <Text type="secondary" style={{ fontSize: 11, whiteSpace: 'nowrap' }}>
                {serverName}
              </Text>
            )}
            {row.reason !== undefined && (
              <span
                data-testid="execution-place-option-reason"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  whiteSpace: 'nowrap',
                  marginInlineStart: 'auto',
                  paddingInlineStart: 16,
                }}
              >
                {row.reason}
              </span>
            )}
          </Radio>
        ))}
      </Radio.Group>
    </div>
  );
};
