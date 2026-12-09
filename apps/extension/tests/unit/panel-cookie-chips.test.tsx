// @vitest-environment jsdom
/**
 * A request Cookies row's chips. Its cell may shorten a chip to an
 * ellipsis, so every chip answers a hover: with its explanation where
 * it has one, with its own word otherwise.
 */

import { CookieChips } from '@openheaders/ui/panel/components/detail/cookies/CookieChips';
import type { CookieRow } from '@openheaders/ui/panel/data/cookies/cookie-model';
import type { CookieRole } from '@openheaders/ui/panel/data/cookies/cookie-role';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

function makeRow(over: Partial<CookieRow> = {}): CookieRow {
  return {
    name: 'sid',
    value: 'abc',
    direction: 'request',
    attribution: 'request-jar',
    id: 'sid',
    size: 6,
    ...over,
  };
}

const role: CookieRole = 'functional';

afterEach(cleanup);

describe('CookieChips hovers', () => {
  it('a chip with no explanation says its own word', () => {
    render(<CookieChips row={makeRow()} role={role} problem={false} thirdParty={true} dropped={false} />);
    expect(screen.getByText('3rd-party').getAttribute('title')).toBe('3rd-party');
  });

  it('a chip with an explanation keeps it', () => {
    const site = 'https://openheaders.io';
    render(
      <CookieChips
        row={makeRow({ partitionKey: site, attribution: 'response-set', direction: 'response' })}
        role={role}
        problem={false}
        thirdParty={false}
        dropped={false}
      />,
    );
    expect(screen.getByText('partitioned').getAttribute('title')).toBe(`Isolated to top-level site: ${site}`);
    expect(screen.getByText('just set').getAttribute('title')).not.toBe('just set');
    expect(screen.getByText('just set').getAttribute('title')).toBeTruthy();
  });

  it('the one-glyph problem chip is the only one marked as not to be shortened', () => {
    render(<CookieChips row={makeRow()} role={role} problem={true} thirdParty={true} dropped={false} />);
    expect(screen.getByText('!').className).toContain('dt-cookie-chip--glyph');
    expect(screen.getByText('3rd-party').className).not.toContain('dt-cookie-chip--glyph');
  });
});
