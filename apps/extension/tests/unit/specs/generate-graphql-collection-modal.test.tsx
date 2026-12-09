/**
 * GenerateGraphqlCollectionModal — the GraphQL spec editor's Generate
 * Collection action. Pins that the collection it makes is made with the
 * word of arrival: a spec brings it in, the person did not make it by
 * hand, and the device holds it until trusted.
 */

import type { Spec } from '@openheaders/core/types';
import { RequestsContext, type RequestsContextValue } from '@openheaders/ui/context';
import GenerateGraphqlCollectionModal from '@openheaders/ui/workbench/components/specs/GenerateGraphqlCollectionModal';
import { cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { useContext } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => undefined,
  removeListener: () => undefined,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

afterEach(cleanup);

const SDL = 'type Query {\n  viewer: String\n}\n';

const SPEC: Spec = {
  schemaVersion: 5,
  uid: 'spc00001',
  path: 'specs/notes-spc00001',
  name: 'Notes API',
  format: 'graphql',
  rootFileUid: 'fil00001',
  files: [{ uid: 'fil00001', fileName: 'schema.graphql', content: SDL }],
};

/** The context as it stands with no provider, with a case's own legs over it. */
function requestsValue(overrides: Partial<RequestsContextValue>): RequestsContextValue {
  const { result, unmount } = renderHook(() => useContext(RequestsContext));
  const standing = result.current;
  unmount();
  return { ...standing, ...overrides };
}

describe('GenerateGraphqlCollectionModal', () => {
  it('makes its collection as one a door brought in', async () => {
    const createCollection = vi.fn<RequestsContextValue['createCollection']>(async (name) => ({
      schemaVersion: 5,
      uid: 'col00001',
      path: `requests/${name}`,
      name,
      variables: [],
      pinnedEnvironmentIds: [],
      defaultEnvironmentId: null,
    }));
    const setCollectionSpecLink = vi.fn(async () => true);
    render(
      <App>
        <RequestsContext.Provider value={requestsValue({ createCollection, setCollectionSpecLink })}>
          <GenerateGraphqlCollectionModal
            open
            spec={SPEC}
            content={SDL}
            editorDirty={false}
            mayGenerate
            onCancel={() => undefined}
          />
        </RequestsContext.Provider>
      </App>,
    );

    fireEvent.click(screen.getByTestId('spec-generate-confirm'));

    await waitFor(() => expect(setCollectionSpecLink).toHaveBeenCalled());
    expect(createCollection.mock.calls).toEqual([['Notes API', { arrival: true }]]);
  });
});
