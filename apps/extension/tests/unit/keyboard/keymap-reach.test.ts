/**
 * The bindings a press reaches, nearest the focus first.
 */

import { bindingsInReach, type KeymapBinding, type KeymapSource, PAGE_SCOPE } from '@openheaders/ui/shared/keyboard';
import { beforeEach, describe, expect, it } from 'vitest';

function binding(): KeymapBinding {
  return { chord: () => 'alt+w', run: () => {} };
}

function pageSource(...bindings: KeymapBinding[]): KeymapSource {
  return { scope: PAGE_SCOPE, read: () => bindings };
}

function fieldSource(element: Element | null, ...bindings: KeymapBinding[]): KeymapSource {
  return { scope: { kind: 'field', element: () => element }, read: () => bindings };
}

function at(selector: string): Element {
  return document.body.querySelector(selector) as Element;
}

beforeEach(() => {
  document.body.innerHTML = `
    <div id="page">
      <div id="toolbar"><input id="box" /></div>
      <button id="row"></button>
    </div>
    <div role="dialog" aria-modal="true"><input id="dialog-box" /></div>
  `;
});

describe('the bindings a press reaches', () => {
  it('are the page’s, in the order its surfaces declared them', () => {
    const first = binding();
    const second = binding();
    const third = binding();

    const reach = [...bindingsInReach([pageSource(first, second), pageSource(third)], at('#row'))];
    expect(reach).toEqual([first, second, third]);
  });

  it('lead with a field’s own while the focus is inside it', () => {
    const page = binding();
    const box = binding();
    const sources = [pageSource(page), fieldSource(at('#box'), box)];

    expect([...bindingsInReach(sources, at('#box'))]).toEqual([box, page]);
    expect([...bindingsInReach(sources, at('#row'))]).toEqual([page]);
  });

  it('lead with the inner of two fields around the focus', () => {
    const toolbar = binding();
    const box = binding();
    const sources = [fieldSource(at('#toolbar'), toolbar), fieldSource(at('#box'), box)];

    expect([...bindingsInReach(sources, at('#box'))]).toEqual([box, toolbar]);
  });

  it('leave out a field that is not drawn', () => {
    const page = binding();

    expect([...bindingsInReach([fieldSource(null, binding()), pageSource(page)], at('#box'))]).toEqual([page]);
  });

  it('hold none of the page’s under a modal dialog, and still a field’s own inside it', () => {
    const page = binding();
    const dialogBox = binding();
    const sources = [pageSource(page), fieldSource(at('#dialog-box'), dialogBox)];

    expect([...bindingsInReach(sources, at('#dialog-box'))]).toEqual([dialogBox]);
    expect([...bindingsInReach([pageSource(page)], at('#dialog-box'))]).toEqual([]);
  });

  it('are the page’s when nothing has the focus', () => {
    const page = binding();

    expect([...bindingsInReach([pageSource(page), fieldSource(at('#box'), binding())], null)]).toEqual([page]);
  });
});
