// @vitest-environment jsdom
/**
 * "Convert to GraphQL request" — the confirmation both of its openers
 * share, by the answer each hands in. Pins:
 *   - for who may convert, a press opens the confirmation and its
 *     Convert sends the conversion;
 *   - for who may not, a press opens nothing;
 *   - the confirmation closes if the answer is lost while it is open,
 *     having sent nothing, and stays closed when the answer comes back.
 */

import type { Request } from '@openheaders/core/types';
import { buildEmptyRequest } from '@openheaders/core/utils';
import { useConvertRequestToGraphql } from '@openheaders/ui/workbench/hooks/useConvertRequestToGraphql';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App, ConfigProvider, Modal } from 'antd';
import type { FC } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { convertRequestToGraphql } = vi.hoisted(() => ({ convertRequestToGraphql: vi.fn() }));

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({ convertRequestToGraphql }),
}));

// Motion off: jsdom never ends an animation, and a confirmation that closed would stay drawn.
ConfigProvider.config({ theme: { token: { motion: false } } });

const confirmations = (): HTMLElement[] => screen.queryAllByTestId('request-convert-graphql-confirm');

// A confirmation is drawn outside the mounted tree, on a timer of its own: the teardown waits for the last one to
// go, so none is drawn after the page is gone.
afterEach(async () => {
  Modal.destroyAll();
  await waitFor(() => expect(confirmations()).toEqual([]));
  cleanup();
  vi.clearAllMocks();
});

const VIEWER_QUERY: Request = {
  ...buildEmptyRequest({ uid: 'req00001', path: 'requests/shop-col00001/viewer-req00001', name: 'Viewer' }),
  method: 'POST',
  url: 'https://api.openheaders.io/graphql',
  body: { type: 'graphql', content: 'query { viewer { id } }' },
};

const Opener: FC<{ mayConvert: boolean }> = ({ mayConvert }) => {
  const convert = useConvertRequestToGraphql(mayConvert);
  return (
    <button type="button" onClick={() => convert(VIEWER_QUERY)}>
      Convert the request
    </button>
  );
};

const opener = (mayConvert: boolean) => (
  <App>
    <Opener mayConvert={mayConvert} />
  </App>
);

function pressTheOpener(): void {
  fireEvent.click(screen.getByText('Convert the request'));
}

const confirmationShown = (): boolean => confirmations().length > 0;

describe("the confirmation of a request's convert to GraphQL", () => {
  it('opens for who may convert, and its Convert sends the conversion', async () => {
    convertRequestToGraphql.mockResolvedValue({ ok: true, graphqlRequest: { uid: 'gql00001', name: 'Viewer' } });
    render(opener(true));
    pressTheOpener();

    await waitFor(() => expect(confirmationShown()).toBe(true));
    fireEvent.click(screen.getByText('Convert'));
    await waitFor(() => expect(convertRequestToGraphql).toHaveBeenCalledWith('req00001'));
  });

  it('opens nothing for who may not convert', async () => {
    const { rerender } = render(opener(false));
    pressTheOpener();

    // A confirmation is drawn a moment after its press: a second press, by who may, is the wait.
    rerender(opener(true));
    pressTheOpener();
    await waitFor(() => expect(confirmationShown()).toBe(true));
    expect(confirmations()).toHaveLength(1);
  });

  it('closes if the answer is lost while it is open, sends nothing, and stays closed when it comes back', async () => {
    const { rerender } = render(opener(true));
    pressTheOpener();
    await waitFor(() => expect(confirmationShown()).toBe(true));

    rerender(opener(false));
    await waitFor(() => expect(confirmationShown()).toBe(false));

    rerender(opener(true));
    await Promise.resolve();
    expect(confirmationShown()).toBe(false);
    expect(convertRequestToGraphql).not.toHaveBeenCalled();
  });
});
