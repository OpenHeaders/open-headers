// @vitest-environment jsdom
/**
 * The line over a pair that shows no difference — it says why, on the
 * reference's blue in the dark theme, and its Hide is one press.
 */

import GitDiffNotice from '@openheaders/ui/workbench/components/panels/git/diff/GitDiffNotice';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(cleanup);

describe('the notice over a pair with no difference', () => {
  it('says why, and offers Hide', () => {
    const onHide = vi.fn();
    render(<GitDiffNotice says="Contents are identical" dark={false} onHide={onHide} />);
    expect(screen.getByTestId('git-diff-notice').textContent).toBe('Contents are identical');
    const hide = screen.getByTestId('git-diff-notice-hide');
    expect(hide.textContent).toBe('Hide');
    fireEvent.click(hide);
    expect(onHide).toHaveBeenCalledTimes(1);
  });

  it('stands on the reference’s blue in the dark theme', () => {
    render(<GitDiffNotice says="Contents are identical" dark onHide={() => {}} />);
    expect(screen.getByTestId('git-diff-notice-line').style.background).toBe('rgb(35, 54, 88)');
  });
});
