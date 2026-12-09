// @vitest-environment jsdom
/**
 * The text body viewer of the Response and Payload tabs, laid out for
 * reading. Pins that a JSON body opens one member per line, that the
 * toggle shows the body as sent and back, that a body the formatter leaves
 * as sent says so on a toggle that cannot be pressed, that XML is laid out
 * and highlighted as XML, and that a body under a generic type is laid out
 * once it is parsed as what it looks like.
 */

import '../helpers/resize-observer';
import TextBodyViewer from '@openheaders/ui/panel/components/detail/TextBodyViewer';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Monaco is out of scope in jsdom: the stand-in draws the text and the grammar it was handed.
vi.mock('@openheaders/ui/panel/components/detail/CodeViewer', () => ({
  default: ({ value, language }: { value: string; language: string }) => (
    <pre data-testid="code" data-language={language}>
      {value}
    </pre>
  ),
}));

const SENT = '{"id":7,"name":"John Doe","teams":["core","docs"]}';
const LAID_OUT = [
  '{',
  '  "id": 7,',
  '  "name": "John Doe",',
  '  "teams": [',
  '    "core",',
  '    "docs"',
  '  ]',
  '}',
].join('\n');
const AS_SENT = 'Shown as sent: this body cannot be pretty printed';

const code = (): Promise<HTMLElement> => screen.findByTestId('code');
const toggle = (): HTMLButtonElement => screen.getByText('{ }') as HTMLButtonElement;

afterEach(cleanup);

describe('a JSON body', () => {
  it('opens one member per line, and the toggle shows it as sent and back', async () => {
    render(<TextBodyViewer text={SENT} declaredMime="application/json" />);

    expect((await code()).textContent).toBe(LAID_OUT);
    expect((await code()).dataset.language).toBe('json');
    expect(toggle().className).toContain('active');
    expect(toggle().title).toBe('Pretty print');
    expect(screen.getByText('8 lines')).toBeTruthy();

    fireEvent.click(toggle());
    expect((await code()).textContent).toBe(SENT);
    expect(toggle().className).not.toContain('active');
    expect(toggle().disabled).toBe(false);

    fireEvent.click(toggle());
    expect((await code()).textContent).toBe(LAID_OUT);
  });

  it('cut mid-way is shown as sent, on a toggle that says so and cannot be pressed', async () => {
    const cut = '{"id":7,"teams":["core","do';
    render(<TextBodyViewer text={cut} declaredMime="application/json" />);

    expect((await code()).textContent).toBe(cut);
    expect(toggle().disabled).toBe(true);
    expect(toggle().className).not.toContain('active');
    expect(toggle().title).toBe(AS_SENT);
  });

  it('of records is laid out record by record and highlighted as JSON', async () => {
    render(<TextBodyViewer text={'{"id":1}\n{"id":2}\n'} declaredMime="application/x-ndjson" />);

    expect((await code()).textContent).toBe('{\n  "id": 1\n}\n{\n  "id": 2\n}');
    expect((await code()).dataset.language).toBe('json');
  });
});

describe('an XML body', () => {
  it('is laid out between its elements and highlighted as XML', async () => {
    render(
      <TextBodyViewer
        text="<user><name>John Doe</name><active/></user>"
        declaredMime="application/xml; charset=utf-8"
      />,
    );

    const shown = await code();
    expect(shown.dataset.language).toBe('xml');
    expect(shown.textContent).toBe('<user>\n  <name>John Doe</name>\n  <active />\n</user>\n');
    expect(toggle().className).toContain('active');
  });

  it('that is not well formed is shown as sent', async () => {
    render(<TextBodyViewer text="<a><b></a>" declaredMime="text/xml" />);

    expect((await code()).textContent).toBe('<a><b></a>');
    expect(toggle().disabled).toBe(true);
    expect(toggle().title).toBe(AS_SENT);
  });
});

describe('a body under a type that says nothing', () => {
  it('draws no toggle until it is parsed as what it looks like, then is laid out', async () => {
    const { container } = render(<TextBodyViewer text={SENT} declaredMime="text/plain;charset=UTF-8" />);

    expect(screen.queryByText('{ }')).toBeNull();
    expect(container.querySelector('pre.dt-body-pre')?.textContent).toBe(SENT);

    fireEvent.click(screen.getByRole('button', { name: /JSON/ }));
    expect((await code()).textContent).toBe(LAID_OUT);
    expect(toggle().className).toContain('active');
  });

  it('a form body keeps its text and gets no toggle', () => {
    const { container } = render(
      <TextBodyViewer text="name=John+Doe&role=admin" declaredMime="application/x-www-form-urlencoded" />,
    );

    expect(screen.queryByText('{ }')).toBeNull();
    expect(container.querySelector('pre.dt-body-pre')?.textContent).toBe('name=John+Doe&role=admin');
  });
});
