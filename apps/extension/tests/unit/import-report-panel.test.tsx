/**
 * ImportReportPanel — the notes of an import or a generation. Pins:
 *   - a clean report renders nothing;
 *   - each line is closed until pressed, its count on the line;
 *   - open, notes that give the same reason are one group with a count
 *     and their places under it;
 *   - a note's internal tag is never shown.
 */

import { createReport, type ImportReport, recordDrop, recordTransform } from '@openheaders/core/import';
import ImportReportPanel, { groupNotesByReason } from '@openheaders/ui/workbench/components/import/ImportReportPanel';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { theme } from 'antd';
import type React from 'react';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(cleanup);

const TEMPLATE_REASON =
  'OpenAPI path templates became path parameters — their values live on the request, under Params.';

function makeReport(): ImportReport {
  const report = createReport('openapi', 3);
  for (const method of ['get', 'delete']) {
    recordTransform(report, {
      path: `paths./notes/{noteId}.${method}.url`,
      from: 'path template /notes/{noteId}',
      to: '/notes/:noteId',
      reason: TEMPLATE_REASON,
    });
  }
  recordTransform(report, {
    path: 'servers',
    from: '2 servers',
    to: '{{baseUrl}} = first server',
    reason: 'Only one base URL imports — the first server became {{baseUrl}}.',
  });
  recordDrop(report, {
    path: 'paths[operations with responses]',
    reason: 'Documented responses on 3 operations not imported here.',
    tracking: '#todo-file-import-examples',
  });
  return report;
}

const Panel: React.FC<{ report: ImportReport }> = ({ report }) => {
  const { token } = theme.useToken();
  return <ImportReportPanel report={report} token={token} />;
};

describe('ImportReportPanel', () => {
  it('renders nothing for a clean report', () => {
    const { container } = render(<Panel report={createReport('openapi', 1)} />);
    expect(container.textContent).toBe('');
  });

  it('shows two closed lines with their counts', () => {
    render(<Panel report={makeReport()} />);
    expect(screen.getByText('3 conversions handled automatically')).toBeTruthy();
    expect(screen.getByText('1 item dropped')).toBeTruthy();
    expect(screen.queryByText(TEMPLATE_REASON)).toBeNull();
    expect(screen.queryAllByTestId('import-note-group')).toHaveLength(0);
  });

  it('opens a line to its notes grouped by reason, the places under each', () => {
    render(<Panel report={makeReport()} />);
    fireEvent.click(screen.getByText('3 conversions handled automatically'));
    const groups = screen.getAllByTestId('import-note-group');
    expect(groups).toHaveLength(2);
    expect(groups[0].textContent).toContain(TEMPLATE_REASON);
    expect(groups[0].textContent).toContain('× 2');
    expect(groups[0].querySelectorAll('li')).toHaveLength(2);
    expect(groups[1].textContent).not.toContain('×');

    fireEvent.click(screen.getByText('3 conversions handled automatically'));
    expect(screen.queryAllByTestId('import-note-group')).toHaveLength(0);
  });

  it('never shows a note’s internal tag', () => {
    render(<Panel report={makeReport()} />);
    fireEvent.click(screen.getByText('1 item dropped'));
    expect(screen.getByText('Documented responses on 3 operations not imported here.')).toBeTruthy();
    expect(document.body.textContent).not.toContain('todo-file-import-examples');
    expect(document.body.textContent).not.toContain('tracking');
  });

  it('groups in the order a reason first appears', () => {
    const groups = groupNotesByReason([{ reason: 'b' }, { reason: 'a' }, { reason: 'b' }]);
    expect(groups.map((g) => [g.reason, g.notes.length])).toEqual([
      ['b', 2],
      ['a', 1],
    ]);
  });
});
