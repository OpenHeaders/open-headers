/**
 * ImportReportPanel — drops + transforms readout shared by the
 * stage-2 import modals (Postman, sectioned multi-source), the spec
 * editor's Generate Collection and the migration report. Renders
 * nothing when the report is clean; the re-import diff flow is a
 * separate panel (`ReimportDiffPanel`).
 *
 * Two lines at most — what was converted, what was left out — each
 * closed until pressed. Open, a line lists its notes grouped by what
 * happened: notes that give the same reason are one group with a
 * count, their places under it. A note's `tracking` tag is the app's
 * own bookkeeping; the stored report keeps it and no line shows it.
 */

import { InfoCircleOutlined, WarningOutlined } from '@ant-design/icons';
import type { ImportDrop, ImportReport, ImportTransform } from '@openheaders/core/import';
import { Alert, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';

type Token = ReturnType<typeof theme.useToken>['token'];

interface NoteGroup<T> {
  reason: string;
  notes: T[];
}

/** Notes that give the same reason, as one group each, in the order a reason first appears. */
export function groupNotesByReason<T extends { reason: string }>(notes: readonly T[]): NoteGroup<T>[] {
  const byReason = new Map<string, NoteGroup<T>>();
  for (const note of notes) {
    const group = byReason.get(note.reason);
    if (group) group.notes.push(note);
    else byReason.set(note.reason, { reason: note.reason, notes: [note] });
  }
  return [...byReason.values()];
}

interface NotesLineProps<T> {
  type: 'info' | 'warning';
  icon: React.ReactNode;
  title: string;
  groups: NoteGroup<T>[];
  renderPlace: (note: T) => React.ReactNode;
  token: Token;
  testid: string;
}

/** One closed line that opens to its groups; the whole line is the press. */
function NotesLine<T>({ type, icon, title, groups, renderPlace, token, testid }: NotesLineProps<T>) {
  const [open, setOpen] = useState(false);
  return (
    <Alert
      type={type}
      showIcon
      icon={icon}
      data-testid={testid}
      title={
        <div
          role="button"
          tabIndex={0}
          aria-expanded={open}
          style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}
          onClick={() => setOpen((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOpen((prev) => !prev);
            }
          }}
        >
          <span
            aria-hidden
            style={{
              display: 'inline-block',
              fontSize: 10,
              color: token.colorTextSecondary,
              transition: 'transform 0.2s ease',
              transform: open ? 'rotate(90deg)' : 'rotate(0deg)',
            }}
          >
            &#9654;
          </span>
          {title}
        </div>
      }
      description={
        open ? (
          <div style={{ fontSize: 12, maxHeight: 180, overflowY: 'auto', overscrollBehavior: 'none' }}>
            {groups.map((group) => (
              <div key={group.reason} style={{ marginBottom: 6 }} data-testid="import-note-group">
                <div>
                  {group.reason}
                  {group.notes.length > 1 && (
                    <span style={{ color: token.colorTextSecondary, marginLeft: 6 }}>× {group.notes.length}</span>
                  )}
                </div>
                <ul style={{ margin: 0, paddingLeft: 16, fontSize: 11, color: token.colorTextSecondary }}>
                  {group.notes.map((note, i) => (
                    <li key={i}>{renderPlace(note)}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : undefined
      }
    />
  );
}

const ImportReportPanel: React.FC<{
  report: ImportReport;
  token: Token;
}> = ({ report, token }) => {
  if (report.drops.length === 0 && report.transforms.length === 0) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {report.transforms.length > 0 && (
        <NotesLine<ImportTransform>
          type="info"
          icon={<InfoCircleOutlined />}
          title={`${report.transforms.length} conversion${report.transforms.length === 1 ? '' : 's'} handled automatically`}
          groups={groupNotesByReason(report.transforms)}
          renderPlace={(t) => (
            <>
              <strong>{t.path}:</strong> {t.from} → <span style={{ color: token.colorPrimary }}>{t.to}</span>
            </>
          )}
          token={token}
          testid="import-notes-transforms"
        />
      )}
      {report.drops.length > 0 && (
        <NotesLine<ImportDrop>
          type="warning"
          icon={<WarningOutlined />}
          title={`${report.drops.length} item${report.drops.length === 1 ? '' : 's'} dropped`}
          groups={groupNotesByReason(report.drops)}
          renderPlace={(d) => (
            <>
              <strong>{d.path}</strong>
              {d.names && d.names.length > 0 && <> · {d.names.join(' · ')}</>}
            </>
          )}
          token={token}
          testid="import-notes-drops"
        />
      )}
    </div>
  );
};

export default ImportReportPanel;
