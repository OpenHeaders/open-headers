/** The tone a status is written in wherever a mock's tab shows one: an answer's line, a call's row. */
export function statusTone(status: number): string {
  if (status >= 500) return 'var(--oh-wf-failure)';
  if (status >= 400) return 'var(--ant-color-warning-text)';
  return 'var(--oh-wf-success)';
}
