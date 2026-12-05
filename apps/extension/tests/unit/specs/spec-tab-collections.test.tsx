// @vitest-environment jsdom
/**
 * A spec tab's collections — Generate Collection in its header, and the
 * Collections list that takes the header's place once one was made:
 * each generated collection with its mark, an Update on its row, and
 * Generate Collection again at its foot. Pins:
 *   - Generate Collection is drawn, in the header and at the list's
 *     foot, only for who may generate, and a press opens its window;
 *   - Update is drawn on a row only for who may update, and a press
 *     opens its window;
 *   - the list itself, each collection's name and its mark are everyone's;
 *   - the two answers stand apart;
 *   - an open window closes when its answer is lost, and does not come
 *     back with the answer;
 *   - Lint leads the header's actions, for everyone, and its panel is
 *     handed this tab's format, this host's answer, and the spec's own
 *     folder with its root file's saved name;
 *   - Preview stands between the two, for everyone, and a press asks the
 *     shell for the Spec Preview window.
 */

import '../../helpers/monaco-page';
import '../../helpers/resize-observer';
// The row above the text reads the editor and keyboard settings off the registry.
import '@openheaders/ui/workbench/settings/schema';

import type { Collection, Spec } from '@openheaders/core/types';
import { AwarenessIdentityProvider } from '@openheaders/ui/shared/awareness';
import { DocsNavProvider } from '@openheaders/ui/shared/docs/use-docs-nav';
import SpecEditorTab from '@openheaders/ui/workbench/components/specs/SpecEditorTab';
import { subscribeSpecPreviewReveal } from '@openheaders/ui/workbench/data/spec-preview-reveal';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveWorkbenchIdentity } from '@/host/surface-identity-resolvers';
import { InAShownWorkspace, seatAPersonWhoMaySave, unseatThePerson } from '../../helpers/save-seating';

const SPEC: Spec = {
  schemaVersion: 5,
  uid: 'spc00001',
  path: 'specs/openheaders-api-spc00001',
  name: 'OpenHeaders API',
  format: 'openapi-3.1',
  rootFileUid: 'fil00001',
  files: [
    {
      uid: 'fil00001',
      fileName: 'openapi.yaml',
      content: "openapi: '3.1.0'\ninfo:\n  title: OpenHeaders API\n  version: '1.0.0'\npaths: {}\n",
    },
  ],
};

/** A collection made from the spec when its text read otherwise: its row says the spec changed. */
const GENERATED: Collection = {
  schemaVersion: 5,
  uid: 'col00001',
  path: 'requests/openheaders-api-col00001',
  name: 'OpenHeaders API requests',
  variables: [],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
  specLink: { specUid: SPEC.uid, sourceHash: 'an-earlier-text' },
};

const { workspace } = vi.hoisted(() => ({ workspace: { collections: [] as Collection[] } }));

vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({ useSpecs: () => [SPEC] }));
vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({ collections: workspace.collections }),
}));
// The text's editor is Monaco; the controls under test sit above it.
vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value }: { value?: string }) => <textarea data-testid="code-editor" value={value} readOnly />,
}));
// The windows have suites of their own; here each is what the tab holds open.
vi.mock('@openheaders/ui/workbench/components/specs/GenerateCollectionModal', () => ({
  default: ({ open }: { open: boolean }) => (open ? <div data-testid="generate-window" /> : null),
}));
vi.mock('@openheaders/ui/workbench/components/specs/UpdateCollectionModal', () => ({
  default: ({ collection }: { collection: Collection }) => <div data-testid="update-window">{collection.name}</div>,
}));

const testIdentity = resolveWorkbenchIdentity();

beforeEach(() => {
  workspace.collections = [];
  return seatAPersonWhoMaySave();
});

afterEach(() => {
  cleanup();
  unseatThePerson();
});

interface Answers {
  generate: boolean;
  update: boolean;
}

const tab = ({ generate, update }: Answers) => (
  <App>
    <AwarenessIdentityProvider value={testIdentity}>
      <DocsNavProvider>
        <InAShownWorkspace>
          <SpecEditorTab
            specUid={SPEC.uid}
            workspaceId={null}
            mayGenerateCollection={generate}
            mayUpdateCollection={update}
          />
        </InAShownWorkspace>
      </DocsNavProvider>
    </AwarenessIdentityProvider>
  </App>
);

const EVERYTHING: Answers = { generate: true, update: true };
const NOTHING: Answers = { generate: false, update: false };

const generate = (): HTMLElement | null => screen.queryByTestId('spec-generate-collection');
const update = (): HTMLElement | null => screen.queryByTestId(`spec-link-update-${GENERATED.uid}`);
const opensTheList = () => fireEvent.click(screen.getByTestId('spec-collections-popover'));

describe("a spec tab's Generate Collection, before any collection was made", () => {
  it('is in the header for who may generate, and a press opens its window', () => {
    render(tab(EVERYTHING));

    fireEvent.click(screen.getByTestId('spec-generate-collection'));

    expect(screen.getByTestId('generate-window')).toBeTruthy();
  });

  it("is absent for who may not, under the spec's name", () => {
    render(tab(NOTHING));

    expect(screen.getByTestId('spec-header-name').textContent).toBe(SPEC.name);
    expect(generate()).toBeNull();
  });

  it('closes its open window when the answer is lost, and the window stays closed when it is back', () => {
    const { rerender } = render(tab(EVERYTHING));
    fireEvent.click(screen.getByTestId('spec-generate-collection'));
    expect(screen.getByTestId('generate-window')).toBeTruthy();

    rerender(tab(NOTHING));
    expect(screen.queryByTestId('generate-window')).toBeNull();
    expect(generate()).toBeNull();

    rerender(tab(EVERYTHING));
    expect(generate()).toBeTruthy();
    expect(screen.queryByTestId('generate-window')).toBeNull();
  });
});

describe("a spec tab's Collections list, once a collection was made", () => {
  beforeEach(() => {
    workspace.collections = [GENERATED];
  });

  it('shows each collection with its mark to who may neither generate nor update, and no control beside them', async () => {
    render(tab(NOTHING));

    opensTheList();

    expect(screen.getByText(GENERATED.name)).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId(`spec-link-drifted-${GENERATED.uid}`)).toBeTruthy());
    expect(update()).toBeNull();
    expect(generate()).toBeNull();
  });

  it('holds Update on the row and Generate Collection at its foot for who may both', () => {
    render(tab(EVERYTHING));

    opensTheList();

    expect(screen.getByText(GENERATED.name)).toBeTruthy();
    expect(update()).toBeTruthy();
    expect(generate()).toBeTruthy();
  });

  it('holds Generate Collection without Update for who may generate and not update', () => {
    render(tab({ generate: true, update: false }));

    opensTheList();

    expect(generate()).toBeTruthy();
    expect(update()).toBeNull();
  });

  it("opens Update's window on a press, and closes it when the answer is lost", async () => {
    const { rerender } = render(tab(EVERYTHING));
    opensTheList();
    // The row's Update waits for the saved text's hash to say the spec changed.
    await waitFor(() => expect(update()).toHaveProperty('disabled', false));

    fireEvent.click(screen.getByTestId(`spec-link-update-${GENERATED.uid}`));
    expect(screen.getByTestId('update-window').textContent).toBe(GENERATED.name);

    rerender(tab({ generate: true, update: false }));

    expect(screen.queryByTestId('update-window')).toBeNull();
    expect(update()).toBeNull();
    expect(screen.getByTestId(`spec-link-drifted-${GENERATED.uid}`)).toBeTruthy();
  });
});

describe("a spec tab's Lint button", () => {
  it('leads the header, before Generate Collection, and stands for who may generate nothing too', () => {
    const { rerender } = render(tab(EVERYTHING));
    const lint = screen.getByTestId('spec-lint');
    const made = screen.getByTestId('spec-generate-collection');
    expect(lint.compareDocumentPosition(made) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    rerender(tab(NOTHING));

    expect(screen.getByTestId('spec-lint')).toBeTruthy();
    expect(generate()).toBeNull();
  });

  it("opens its panel on this tab's own text: an OpenAPI text no rules checked on a host that runs none", () => {
    render(tab(NOTHING));

    fireEvent.click(screen.getByTestId('spec-lint'));

    expect(screen.getByTestId('spec-lint-not-checked-here').textContent).toBe(
      'The OpenAPI rules did not check this text here; the command oh spec lint does.',
    );
  });

  it("prints the command for this spec's own folder and its root file's saved name", () => {
    render(tab(NOTHING));

    fireEvent.click(screen.getByTestId('spec-lint'));
    fireEvent.click(screen.getByRole('radio', { name: 'Command' }));

    expect(screen.getByTestId('spec-lint-command-line').textContent).toBe(
      'oh spec lint specs/openheaders-api-spc00001/openapi.yaml',
    );
  });
});

describe("a spec tab's Preview button", () => {
  it('sits between Lint and Generate Collection, for everyone, and each press asks the shell for the Spec Preview window', () => {
    const asked = vi.fn();
    const stop = subscribeSpecPreviewReveal(asked);
    const { rerender } = render(tab(EVERYTHING));
    const preview = screen.getByTestId('spec-preview-open');
    expect(preview.textContent).toBe('Preview');
    const follows = (first: Element, second: Element) =>
      (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    expect(follows(screen.getByTestId('spec-lint'), preview)).toBe(true);
    expect(follows(preview, screen.getByTestId('spec-generate-collection'))).toBe(true);

    fireEvent.click(preview);
    fireEvent.click(preview);
    expect(asked).toHaveBeenCalledTimes(2);

    rerender(tab(NOTHING));
    fireEvent.click(screen.getByTestId('spec-preview-open'));
    expect(asked).toHaveBeenCalledTimes(3);
    stop();
  });
});
