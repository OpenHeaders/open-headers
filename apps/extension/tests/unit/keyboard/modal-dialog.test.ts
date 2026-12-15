/**
 * The modal dialog on top: the one drawn, and of two the one painted
 * over the other.
 */

import { isModalDialogShown, topModalDialog } from '@openheaders/ui/shared/keyboard';
import { afterEach, describe, expect, it } from 'vitest';

/** A dialog the way the app's are drawn: a holder beside the page, a wrap that sets the level, the dialog in it. */
function showDialog(id: string, level?: number): void {
  const wrap = level === undefined ? '<div>' : `<div style="position: fixed; z-index: ${level}">`;
  document.body.insertAdjacentHTML(
    'beforeend',
    `<div id="${id}-holder">${wrap}<div id="${id}" role="dialog" aria-modal="true"></div></div></div>`,
  );
}

function at(id: string): HTMLElement {
  return document.getElementById(id) as HTMLElement;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the modal dialog on top', () => {
  it('is none while no dialog is in the document', () => {
    expect(topModalDialog()).toBeNull();
    expect(isModalDialogShown()).toBe(false);
  });

  it('is the one dialog drawn', () => {
    showDialog('settings', 1000);

    expect(topModalDialog()).toBe(at('settings'));
    expect(isModalDialogShown()).toBe(true);
  });

  it('is none once the dialog is closed, though it is kept in the document', () => {
    showDialog('settings', 1000);
    at('settings-holder').style.display = 'none';

    expect(topModalDialog()).toBeNull();
    expect(isModalDialogShown()).toBe(false);
  });

  it('is the later in the document of two at one level', () => {
    showDialog('settings', 1000);
    showDialog('confirm', 1000);

    expect(topModalDialog()).toBe(at('confirm'));
  });

  it('is the one at the higher level, though it is the earlier in the document', () => {
    showDialog('merge-conflict', 1100);
    showDialog('settings', 1000);

    expect(topModalDialog()).toBe(at('merge-conflict'));
  });

  it('is the one beneath again once the dialog over it is closed', () => {
    showDialog('settings', 1000);
    showDialog('confirm', 1000);
    at('confirm-holder').style.display = 'none';

    expect(topModalDialog()).toBe(at('settings'));
  });

  it('reads a dialog that sets no level as beneath one that does', () => {
    showDialog('levelled', 1000);
    showDialog('plain');

    expect(topModalDialog()).toBe(at('levelled'));
  });

  it('reads the level of the outermost element that sets one', () => {
    showDialog('settings', 1000);
    document.body.insertAdjacentHTML(
      'beforeend',
      '<div style="position: fixed; z-index: 1200"><div style="position: relative; z-index: 1"><div id="drawer" role="dialog" aria-modal="true"></div></div></div>',
    );
    showDialog('confirm', 1100);

    expect(topModalDialog()).toBe(at('drawer'));
  });
});
