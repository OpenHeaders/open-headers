// @vitest-environment jsdom
/**
 * The encoded value dialog's Save, on the Save chord: the dialog names
 * its place, so its own Save answers while it is shown, nothing beneath
 * it does, and nothing at all under a dialog shown over it.
 *
 * The shared code editor is stood in by a plain <textarea>: the
 * dialog's contract is the decoded text in and out.
 */

import { useSaveKey } from '@openheaders/ui/shared/hooks/dom/useSaveKey';
import EncodedValueModal from '@openheaders/ui/workbench/components/value-editors/EncodedValueModal';
import '@openheaders/ui/workbench/settings/schema';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App, Modal } from 'antd';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../helpers/monaco-page';
import '../../helpers/resize-observer';

vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value, onChange }: { value?: string; onChange?: (next: string) => void }) => (
    <textarea data-testid="code-editor" value={value} onChange={(e) => onChange?.(e.target.value)} />
  ),
}));

/** A document open on the page beneath the dialog, with a Save of its own. */
function DocumentBeneath({ onSave }: { onSave: () => void }): null {
  useSaveKey(onSave);
  return null;
}

const upperCased = (text: string): string => text.toUpperCase();

/** Dispatch the Save chord; `true` when the press was left as it came. */
const pressSave = (): boolean =>
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', metaKey: true, cancelable: true }));

const typeOver = (text: string): void => {
  fireEvent.change(screen.getByTestId('code-editor'), { target: { value: text } });
};

afterEach(cleanup);

describe('the encoded value dialog, at a press of Save', () => {
  it('saves its own text, and not the document beneath it', () => {
    const onSave = vi.fn<(decoded: string) => void>();
    const documentSave = vi.fn<() => void>();
    render(
      <App>
        <DocumentBeneath onSave={documentSave} />
        <EncodedValueModal
          open
          title="Base64 value"
          decoded="first"
          encode={upperCased}
          onSave={onSave}
          onCancel={vi.fn()}
        />
      </App>,
    );
    typeOver('second');

    expect(pressSave()).toBe(false);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith('second');
    expect(documentSave).not.toHaveBeenCalled();
  });

  it('saves nothing under a dialog shown over it, and the press is taken', () => {
    const onSave = vi.fn<(decoded: string) => void>();
    const documentSave = vi.fn<() => void>();
    render(
      <App>
        <DocumentBeneath onSave={documentSave} />
        <EncodedValueModal
          open
          title="Base64 value"
          decoded="first"
          encode={upperCased}
          onSave={onSave}
          onCancel={vi.fn()}
        />
        <Modal open title="Discard the changes?" />
      </App>,
    );
    typeOver('second');

    expect(pressSave()).toBe(false);
    expect(onSave).not.toHaveBeenCalled();
    expect(documentSave).not.toHaveBeenCalled();
  });
});
