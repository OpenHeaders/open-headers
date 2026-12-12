// @vitest-environment jsdom
/**
 * TextPayload (ws/sse preview panes) — the Monaco-backed text branch.
 * Pins:
 *   - a non-JSON text payload renders through the panel CodeViewer
 *     (plaintext, read-only) — the viewer's own planes (JWT underline,
 *     whole-buffer Decode chip) carry the decode ladder, so a wholly-
 *     encoded or wholly-JWT frame needs no local wiring here;
 *   - a JSON payload opens in Data: the Response section's text
 *     viewer, JSON-colored and pretty printed, with its `{ }` toggle;
 *     Preview shows the tree in its place;
 *   - the viewer is always read-only — frames are transient, there is
 *     never a write-back.
 *
 * The panel CodeViewer is mocked to a `<pre>` exposing its props — the
 * contract under test is the branch wiring, not Monaco.
 */

import { TextPayload } from '@openheaders/ui/panel/components/detail/streams/MessagePreview';
import '@openheaders/ui/workbench/settings/schema';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@openheaders/ui/panel/components/detail/CodeViewer', () => ({
  // Read-only unless told otherwise, as the viewer itself is.
  default: ({ value, language, readOnly = true }: { value: string; language: string; readOnly?: boolean }) => (
    <pre data-testid="monaco-viewer" data-language={language} data-readonly={String(readOnly)}>
      {value}
    </pre>
  ),
}));

afterEach(cleanup);

describe('TextPayload — Monaco text branch', () => {
  it('renders a non-JSON payload through the read-only plaintext viewer', async () => {
    render(
      <App>
        <TextPayload text={btoa('user@openheaders.io:hunter2!!')} />
      </App>,
    );
    const viewer = await screen.findByTestId('monaco-viewer');
    expect(viewer.textContent).toBe(btoa('user@openheaders.io:hunter2!!'));
    expect(viewer.getAttribute('data-language')).toBe('plaintext');
    expect(viewer.getAttribute('data-readonly')).toBe('true');
  });

  it('a JSON payload opens in Data: the viewer JSON-colored, pretty printed and read-only', async () => {
    render(
      <App>
        <TextPayload text='{"userId":123,"role":"admin"}' />
      </App>,
    );
    const viewer = await screen.findByTestId('monaco-viewer');
    expect(viewer.getAttribute('data-language')).toBe('json');
    expect(viewer.getAttribute('data-readonly')).toBe('true');
    expect(viewer.textContent).toBe('{\n  "userId": 123,\n  "role": "admin"\n}');
    expect(document.querySelector('.dt-msg-preview-json')).toBeNull();
    expect(screen.getByRole('button', { name: 'Data' }).className).toContain('active');
    expect(screen.getByRole('button', { name: 'Preview' }).className).not.toContain('active');
  });

  it('the { } toggle shows the payload as sent, and lays it out again', async () => {
    render(
      <App>
        <TextPayload text='{"userId":123,"role":"admin"}' />
      </App>,
    );
    await screen.findByTestId('monaco-viewer');
    fireEvent.click(screen.getByTitle('Pretty print'));
    expect((await screen.findByTestId('monaco-viewer')).textContent).toBe('{"userId":123,"role":"admin"}');
    fireEvent.click(screen.getByTitle('Pretty print'));
    expect((await screen.findByTestId('monaco-viewer')).textContent).toBe('{\n  "userId": 123,\n  "role": "admin"\n}');
  });

  it('Preview shows the tree in the viewer’s place, and Data brings the viewer back', async () => {
    render(
      <App>
        <TextPayload text='{"userId":123,"role":"admin"}' />
      </App>,
    );
    await screen.findByTestId('monaco-viewer');
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(screen.queryByTestId('monaco-viewer')).toBeNull();
    expect(document.querySelector('.dt-msg-preview-json')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Preview' }).className).toContain('active');
    expect(screen.getByRole('button', { name: 'Data' }).className).not.toContain('active');
    fireEvent.click(screen.getByRole('button', { name: 'Data' }));
    expect(await screen.findByTestId('monaco-viewer')).toBeTruthy();
    expect(document.querySelector('.dt-msg-preview-json')).toBeNull();
  });

  it('the tree opens two deep', async () => {
    render(
      <App>
        <TextPayload text='{"user":{"name":{"first":"John"}}}' />
      </App>,
    );
    await screen.findByTestId('monaco-viewer');
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    const folds = [...document.querySelectorAll('.dt-msg-preview-json details')].map((fold) =>
      fold.hasAttribute('open'),
    );
    expect(folds).toEqual([true, true, false]);
  });

  it('JSON with blanks around it is JSON still', async () => {
    render(
      <App>
        <TextPayload text={' \n{"userId":123}\n'} />
      </App>,
    );
    await screen.findByTestId('monaco-viewer');
    expect(screen.getByRole('button', { name: 'Data' })).toBeTruthy();
  });

  it.each(['42', '"quoted"', 'true', 'null'])('%s is text, with nothing to lay out: no mode switch', async (text) => {
    render(
      <App>
        <TextPayload text={text} />
      </App>,
    );
    const viewer = await screen.findByTestId('monaco-viewer');
    expect(viewer.getAttribute('data-language')).toBe('plaintext');
    expect(screen.queryByRole('button', { name: 'Data' })).toBeNull();
  });

  it('a payload that is not JSON gets no mode switch', async () => {
    render(
      <App>
        <TextPayload text="plain text" />
      </App>,
    );
    await screen.findByTestId('monaco-viewer');
    expect(screen.queryByRole('button', { name: 'Data' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Preview' })).toBeNull();
  });
});
