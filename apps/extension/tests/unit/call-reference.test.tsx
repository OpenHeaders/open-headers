// @vitest-environment jsdom
/**
 * A reference to a value of the call a mock answers — `{{call.…}}` —
 * as a field reads it. In a mock's answer one that names a value a
 * call has is valid and one that names none is not; anywhere else
 * every one is out of place. Its hover is a readout of its own: no
 * value, no edit, no create.
 */

import { SuggestionContextProvider, TemplateInput } from '@openheaders/ui/workbench/components/template-input';
import CallReferencePopover from '@openheaders/ui/workbench/components/template-input/CallReferencePopover';
import { classifyCallReference } from '@openheaders/ui/workbench/components/template-input/use-ref-classifier';
import { VariablePopoverProvider } from '@openheaders/ui/workbench/components/template-input/VariablePopoverHost';
import '@openheaders/ui/workbench/settings/schema';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

beforeAll(() => {
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  const scope = globalThis as unknown as { ResizeObserver?: typeof ResizeObserver };
  if (typeof scope.ResizeObserver === 'undefined') {
    scope.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
  }
});

afterEach(cleanup);

describe('classifyCallReference', () => {
  it('reads a name of a value a call has as resolved', () => {
    for (const inner of [
      'call.method',
      'call.path',
      'call.body',
      'call.path.id',
      'call.query.tag',
      ' call.headers.X-Plan ',
    ]) {
      expect(classifyCallReference(inner)).toBe('resolved');
    }
    expect(classifyCallReference('call.body.tags[0].id')).toBe('resolved');
  });

  it('reads a name of none as unresolved', () => {
    for (const inner of ['call.url', 'call.headers', 'call.cookies.sid', 'call.body.tags[*].id']) {
      expect(classifyCallReference(inner)).toBe('unresolved');
    }
  });

  it('leaves every other reference to the resolver', () => {
    for (const inner of ['method', 'env.call', 'dynamic.uuid', 'call.', '', 'calls.method']) {
      expect(classifyCallReference(inner)).toBeNull();
    }
  });
});

const VALUE = '{{call.method}} {{call.url}} {{call.headers.X-Plan}}';

function field(mockAnswer: boolean) {
  return render(
    <VariablePopoverProvider>
      <SuggestionContextProvider value={{ mockAnswer }}>
        <TemplateInput value={VALUE} onChange={vi.fn()} flagUnresolved />
      </SuggestionContextProvider>
    </VariablePopoverProvider>,
  );
}

const token = (container: HTMLElement, inner: string) =>
  container.querySelector<HTMLElement>(`[data-ref="${inner}"]`) ?? document.createElement('span');

describe("a field in a mock's answer", () => {
  it('colours a value of the call as valid and a name of none as not', () => {
    const { container } = field(true);
    expect(token(container, 'call.method').className).toContain('oh-template-ref-resolved');
    expect(token(container, 'call.headers.X-Plan').className).toContain('oh-template-ref-resolved');
    expect(token(container, 'call.url').className).toContain('oh-template-ref-unresolved');
    expect(container.querySelector('.oh-template-input-unresolved-dot')).toBeTruthy();
  });

  it('hovering a value says which value it is, with nothing to edit or save', () => {
    const { container } = field(true);
    fireEvent.mouseOver(token(container, 'call.headers.X-Plan'));
    const card = screen.getByTestId('oh-call-reference-popover');
    expect(card.textContent).toContain('{{call.headers.X-Plan}}');
    expect(screen.getByTestId('oh-call-reference-member').textContent).toContain('Header');
    expect(card.textContent).toContain('Each call the mock answers fills it in.');
    expect(card.querySelector('[contenteditable="true"]')).toBeNull();
    expect(card.querySelector('button')).toBeNull();
  });

  it('hovering a name of no value says it stays as written', () => {
    const { container } = field(true);
    fireEvent.mouseOver(token(container, 'call.url'));
    expect(screen.getByTestId('oh-call-reference-unread').textContent).toBe(
      'Names no value of the call, so it stays as written.',
    );
    expect(screen.queryByTestId('oh-call-reference-member')).toBeNull();
  });
});

describe('a field anywhere else', () => {
  it('colours every reference to the call as out of place', () => {
    const { container } = field(false);
    for (const inner of ['call.method', 'call.url', 'call.headers.X-Plan']) {
      expect(token(container, inner).className).toContain('oh-template-ref-unresolved');
    }
  });

  it('hovering one says where a call is read, and offers no variable to create', () => {
    const { container } = field(false);
    fireEvent.mouseOver(token(container, 'call.method'));
    const card = screen.getByTestId('oh-call-reference-popover');
    expect(screen.getByTestId('oh-call-reference-unread').textContent).toBe(
      "Call references ({{call.<value>}}) are only valid inside a mock's answer.",
    );
    expect(card.querySelector('[contenteditable="true"]')).toBeNull();
    expect(card.querySelector('button')).toBeNull();
  });
});

describe('CallReferencePopover', () => {
  it('names each of the seven values by its own word', () => {
    const cases: Array<[string, string]> = [
      ['call.method', 'Method'],
      ['call.path', 'Path'],
      ['call.path.id', 'Path value'],
      ['call.query.tag', 'Query'],
      ['call.headers.X-Plan', 'Header'],
      ['call.body', 'Body'],
      ['call.body.title', 'Body value'],
    ];
    for (const [reference, word] of cases) {
      const anchor = document.createElement('span');
      document.body.appendChild(anchor);
      render(<CallReferencePopover anchorEl={anchor} reference={reference} mockAnswer />);
      expect(screen.getByTestId('oh-call-reference-member').lastChild?.textContent).toBe(word);
      cleanup();
    }
  });
});
