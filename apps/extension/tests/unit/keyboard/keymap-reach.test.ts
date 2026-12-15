/**
 * The bindings a press reaches, nearest the focus first.
 */

import {
  bindingsInReach,
  type KeymapBinding,
  type KeymapSource,
  LAYER_SCOPE,
  PAGE_SCOPE,
} from '@openheaders/ui/shared/keyboard';
import { beforeEach, describe, expect, it } from 'vitest';

function binding(): KeymapBinding {
  return { chord: () => 'alt+w', run: () => {} };
}

function pageSource(...bindings: KeymapBinding[]): KeymapSource {
  return { scope: PAGE_SCOPE, read: () => bindings };
}

function layerSource(...bindings: KeymapBinding[]): KeymapSource {
  return { scope: LAYER_SCOPE, read: () => bindings };
}

function fieldSource(element: Element | null, ...bindings: KeymapBinding[]): KeymapSource {
  return { scope: { kind: 'field', element: () => element }, read: () => bindings };
}

function at(selector: string): Element {
  return document.body.querySelector(selector) as Element;
}

/** Show a modal dialog over the page, the way the app's dialogs are drawn: beside the page, not in it. */
function showDialog(): void {
  document.body.insertAdjacentHTML(
    'beforeend',
    '<div id="dialog-root"><div role="dialog" aria-modal="true"><input id="dialog-box" /></div></div>',
  );
}

beforeEach(() => {
  document.body.innerHTML = `
    <div id="page">
      <div id="toolbar"><input id="box" /></div>
      <button id="row"></button>
    </div>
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
    showDialog();
    const page = binding();
    const dialogBox = binding();
    const sources = [pageSource(page), fieldSource(at('#dialog-box'), dialogBox)];

    expect([...bindingsInReach(sources, at('#dialog-box'))]).toEqual([dialogBox]);
    expect([...bindingsInReach([pageSource(page)], at('#dialog-box'))]).toEqual([]);
  });

  it('hold the layers ahead of the page, the one declared last first', () => {
    const page = binding();
    const popover = binding();
    const dialog = binding();
    const sources = [layerSource(popover), pageSource(page), layerSource(dialog)];

    expect([...bindingsInReach(sources, at('#row'))]).toEqual([dialog, popover, page]);
  });

  it('hold a field’s own ahead of the layers', () => {
    const popover = binding();
    const box = binding();
    const sources = [fieldSource(at('#box'), box), layerSource(popover)];

    expect([...bindingsInReach(sources, at('#box'))]).toEqual([box, popover]);
  });

  it('still hold the layers under a modal dialog, where the page is quiet', () => {
    showDialog();
    const page = binding();
    const dialog = binding();

    expect([...bindingsInReach([pageSource(page), layerSource(dialog)], at('#dialog-box'))]).toEqual([dialog]);
  });

  it('hold none of the page’s while a modal dialog is shown, wherever the focus is', () => {
    showDialog();
    // A dropdown opened from the dialog is drawn beside it, not in it.
    document.body.insertAdjacentHTML('beforeend', '<div id="dropdown"><input id="dropdown-box" /></div>');
    const page = binding();
    const dropdownBox = binding();
    const sources = [pageSource(page), fieldSource(at('#dropdown-box'), dropdownBox)];

    expect([...bindingsInReach(sources, at('#dropdown-box'))]).toEqual([dropdownBox]);
    expect([...bindingsInReach(sources, at('#row'))]).toEqual([]);
    expect([...bindingsInReach(sources, null)]).toEqual([]);
  });

  it('are the page’s again once the dialog is closed, though it is kept in the document', () => {
    showDialog();
    const page = binding();
    (at('#dialog-root') as HTMLElement).style.display = 'none';

    expect([...bindingsInReach([pageSource(page)], at('#row'))]).toEqual([page]);
  });

  it('are the page’s again over a dialog a style sheet hides', () => {
    showDialog();
    const page = binding();
    document.head.insertAdjacentHTML('beforeend', '<style id="hide">.closed { display: none; }</style>');
    at('#dialog-root').classList.add('closed');

    expect([...bindingsInReach([pageSource(page)], at('#row'))]).toEqual([page]);
    document.getElementById('hide')?.remove();
  });

  it('are the page’s when nothing has the focus', () => {
    const page = binding();

    expect([...bindingsInReach([pageSource(page), fieldSource(at('#box'), binding())], null)]).toEqual([page]);
  });
});
