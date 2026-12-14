import { EditorSizesProvider } from '@openheaders/ui/workbench/components/editor-sizes/EditorSizesProvider';
import SpecCardCode from '@openheaders/ui/workbench/components/panels/spec-preview/SpecCardCode';
import { SPEC_SIZE_STEP } from '@openheaders/ui/workbench/components/panels/spec-preview/spec-card-sizes';
import { act, cleanup, render as mount, screen } from '@testing-library/react';
import type React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

/** What the code view was given, as the card's own view of code gives it. */
interface Given {
  value?: string;
  language?: string;
  readOnly?: boolean;
  variableAutoComplete?: boolean;
  minHeight?: number;
  onEditorMount?: (editor: unknown, monacoApi: unknown) => void;
  wordWrapOverride?: string;
  textSizeOverride?: { fontSize: number; lineHeight: number };
  cornerExtra?: unknown;
}

/** The view as a spec surface mounts it: at the step every one is drawn at. */
const render = (view: React.ReactElement) =>
  mount(<EditorSizesProvider step={SPEC_SIZE_STEP}>{view}</EditorSizesProvider>);

const given = vi.hoisted(() => ({ last: null as Given | null }));

// The code view is the app's Monaco host: here a field that holds what it was given.
vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: (props: Given) => {
    given.last = props;
    return <textarea data-testid="code-editor" value={props.value} readOnly={props.readOnly} onChange={() => {}} />;
  },
}));

/** A mounted view that says a line is 20 px high and its lines take `content.height`. */
function mounted(content: { height: number }) {
  const said = { changed: () => {} };
  const editor = {
    getOption: () => 20,
    getContentHeight: () => content.height,
    onDidContentSizeChange: (listener: () => void) => {
      said.changed = listener;
      return { dispose: () => {} };
    },
  };
  act(() => given.last?.onEditorMount?.(editor, { editor: { EditorOption: { lineHeight: 0 } } }));
  return said;
}

afterEach(() => {
  cleanup();
  given.last = null;
});

describe('a part’s own lines as code', () => {
  it('is the app’s code view, read only, in the syntax the lines are written in, its long lines wrapped, with no variable in it dressed', () => {
    render(<SpecCardCode text={'type: object'} syntax="yaml" />);
    expect(screen.getByTestId('spec-card-code').getAttribute('data-syntax')).toBe('yaml');
    expect(given.last).toMatchObject({
      value: 'type: object',
      language: 'yaml',
      readOnly: true,
      variableAutoComplete: false,
      wordWrapOverride: 'on',
    });
    cleanup();
    render(<SpecCardCode text={'{}'} syntax="json" />);
    expect(given.last?.language).toBe('json');
  });

  it('is set in the card’s own letters of code, whatever the editor’s settings say: its smaller text, on a line of its own', () => {
    render(<SpecCardCode text={'{}'} syntax="json" />);
    expect(given.last?.textSizeOverride).toEqual({ fontSize: 10, lineHeight: 14 });
  });

  it('is as tall as its lines, as the view says what they take, and never taller than seventeen of them', () => {
    render(<SpecCardCode text={'a: 1\nb: 2\nc: 3'} syntax="yaml" />);
    // Until the view is mounted a line is taken to be as high as the card says one is.
    expect(given.last?.minHeight).toBe(42);
    const content = { height: 61 };
    const said = mounted(content);
    expect(given.last?.minHeight).toBe(61);
    // Lines that take more room — wrapped, or more of them — are followed, up to seventeen lines of the view's own.
    content.height = 200;
    act(() => said.changed());
    expect(given.last?.minHeight).toBe(200);
    content.height = 900;
    act(() => said.changed());
    expect(given.last?.minHeight).toBe(340);
  });

  it('stands what its host gives it in the view’s corner, and nothing there without', () => {
    render(<SpecCardCode text={'{}'} syntax="json" />);
    expect(given.last?.cornerExtra).toBeNull();
    cleanup();
    const mark = <button type="button">out</button>;
    render(<SpecCardCode text={'{}'} syntax="json" corner={mark} />);
    expect(given.last?.cornerExtra).toBe(mark);
  });

  it('starts a long text at seventeen lines', () => {
    render(<SpecCardCode text={Array.from({ length: 40 }, (_, line) => `k${line}: 1`).join('\n')} syntax="yaml" />);
    expect(given.last?.minHeight).toBe(238);
  });
});
