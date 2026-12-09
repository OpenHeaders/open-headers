/**
 * The popup's room — its window is as tall as the home, and as tall as
 * a dialog while one is open: a dialog marks the document, and the
 * stylesheet reads the mark.
 *
 * Pins:
 *   - a dialog's ask marks the document while it is open, and the mark
 *     goes when it closes or is taken away;
 *   - the mark stays until the last open dialog has gone;
 *   - a dialog that leaves with an animation keeps the room until it
 *     says it has left, and a second opening before that keeps it too;
 *   - where no room is kept (the side panel) the document is left alone;
 *   - the popup's own dialogs ask: the New rule palette, the Debug
 *     Network card, the shortcut list and the tour.
 */

import '../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/schema/keyboard';
import '@openheaders/ui/workbench/settings/schema/keyboard-popup';
import '@openheaders/ui/workbench/settings/schema/rules-engine';
import { AddRulePalette } from '@openheaders/ui/popup/components/AddRulePalette';
import DebugNetworkPanel from '@openheaders/ui/popup/components/DebugNetworkPanel';
import KeyboardShortcutsOverlay from '@openheaders/ui/popup/components/KeyboardShortcutsOverlay';
import OnboardingTour from '@openheaders/ui/popup/components/OnboardingTour';
import { PopupRoomProvider, usePopupDialogRoom, usePopupModalRoom } from '@openheaders/ui/popup/room/PopupRoom';
import { SurfaceProvider } from '@openheaders/ui/shared/surface';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
} from '@openheaders/ui/workbench/settings/store';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import type React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@openheaders/ui/popup/shortcuts/KeyboardNavContext', () => ({
  useKeyboardNav: () => ({ setIsTourOpen: () => {} }),
}));

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

/** What the stylesheet reads: `dialog` while a dialog has the room, nothing otherwise. */
const room = (): string | undefined => document.documentElement.dataset.popupRoom;

const Dialog: React.FC<{ open: boolean }> = ({ open }) => {
  usePopupDialogRoom(open);
  return null;
};

/** The callback the last drawn leaving dialog was handed. */
let hasLeft: () => void = () => {
  throw new Error('no leaving dialog was drawn');
};
const LeavingDialog: React.FC<{ open: boolean }> = ({ open }) => {
  hasLeft = usePopupModalRoom(open);
  return null;
};

// jsdom runs no animation, so a modal's leaving never ends by itself; the
// motion library listens under the name the page's styles answer to.
const MOTION_ENDS = ['animationend', 'transitionend', 'webkitAnimationEnd', 'webkitTransitionEnd'];

/** Ends a modal's leaving, once the modal has begun to leave. */
async function leavingEnds(): Promise<void> {
  await waitFor(() => {
    act(() => {
      for (const part of document.querySelectorAll('.ant-modal-root *')) {
        for (const name of MOTION_ENDS) part.dispatchEvent(new Event(name));
      }
    });
    expect(room()).toBeUndefined();
  });
}

const inPopup = (children: React.ReactNode): React.ReactElement => (
  <SurfaceProvider mode="popup">
    <PopupRoomProvider>{children}</PopupRoomProvider>
  </SurfaceProvider>
);

// antd reads the width's breakpoints, which jsdom does not answer.
beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
});

beforeEach(async () => {
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  __resetStoreForTests();
  delete document.documentElement.dataset.popupRoom;
});

describe("a dialog's room in the popup", () => {
  it('marks the document while the dialog is open, and not before', () => {
    const { rerender } = render(inPopup(<Dialog open={false} />));
    expect(room()).toBeUndefined();

    rerender(inPopup(<Dialog open />));
    expect(room()).toBe('dialog');

    rerender(inPopup(<Dialog open={false} />));
    expect(room()).toBeUndefined();
  });

  it('gives the room back when an open dialog is taken away', () => {
    const { unmount } = render(inPopup(<Dialog open />));
    expect(room()).toBe('dialog');

    unmount();
    expect(room()).toBeUndefined();
  });

  it('keeps the room until the last open dialog has gone', () => {
    const both = (first: boolean, second: boolean): React.ReactElement =>
      inPopup(
        <>
          <Dialog open={first} />
          <Dialog open={second} />
        </>,
      );
    const { rerender } = render(both(true, true));
    expect(room()).toBe('dialog');

    rerender(both(false, true));
    expect(room()).toBe('dialog');

    rerender(both(false, false));
    expect(room()).toBeUndefined();

    rerender(both(true, false));
    expect(room()).toBe('dialog');
  });

  it('leaves the document alone where no room is kept: the side panel', () => {
    render(
      <SurfaceProvider mode="sidepanel">
        <Dialog open />
        <LeavingDialog open />
      </SurfaceProvider>,
    );

    expect(room()).toBeUndefined();
  });
});

describe('a dialog that leaves with an animation', () => {
  it('keeps the room after it closes, until it says it has left', () => {
    const { rerender } = render(inPopup(<LeavingDialog open={false} />));
    expect(room()).toBeUndefined();

    rerender(inPopup(<LeavingDialog open />));
    expect(room()).toBe('dialog');

    rerender(inPopup(<LeavingDialog open={false} />));
    expect(room()).toBe('dialog');

    act(() => hasLeft());
    expect(room()).toBeUndefined();
  });

  it('keeps the room when it opens again before it has left', () => {
    const { rerender } = render(inPopup(<LeavingDialog open />));
    rerender(inPopup(<LeavingDialog open={false} />));
    rerender(inPopup(<LeavingDialog open />));
    expect(room()).toBe('dialog');

    // The first leaving's end arrives late: the dialog is open again.
    act(() => hasLeft());
    expect(room()).toBe('dialog');
  });

  it('gives the room back when it is taken away while leaving', () => {
    const { rerender, unmount } = render(inPopup(<LeavingDialog open />));
    rerender(inPopup(<LeavingDialog open={false} />));
    expect(room()).toBe('dialog');

    unmount();
    expect(room()).toBeUndefined();
  });
});

describe("the popup's own dialogs ask for the room", () => {
  it('the Debug Network card: while it is open, and until it has left', async () => {
    const card = (open: boolean): React.ReactElement => inPopup(<DebugNetworkPanel open={open} onClose={() => {}} />);
    const { rerender } = render(card(false));
    expect(room()).toBeUndefined();

    rerender(card(true));
    await waitFor(() => expect(screen.getByText('Debug Network')).toBeTruthy());
    expect(room()).toBe('dialog');

    rerender(card(false));
    expect(room()).toBe('dialog');
    await leavingEnds();
  });

  it('the New rule palette: while it is open, and until it has left', async () => {
    const palette = (open: boolean): React.ReactElement =>
      inPopup(<AddRulePalette open={open} onClose={() => {}} onSelect={() => {}} />);
    const { rerender } = render(palette(false));
    expect(room()).toBeUndefined();

    rerender(palette(true));
    await waitFor(() => expect(screen.getByPlaceholderText('Search rule types and templates…')).toBeTruthy());
    expect(room()).toBe('dialog');

    rerender(palette(false));
    expect(room()).toBe('dialog');
    await leavingEnds();
  });

  it('the shortcut list: while it is shown', () => {
    const list = (visible: boolean): React.ReactElement =>
      inPopup(<KeyboardShortcutsOverlay visible={visible} onClose={() => {}} />);
    const { rerender } = render(list(false));
    expect(room()).toBeUndefined();

    rerender(list(true));
    expect(screen.getByText('Keyboard Shortcuts')).toBeTruthy();
    expect(room()).toBe('dialog');

    rerender(list(false));
    expect(room()).toBeUndefined();
  });

  it('the tour: while it is shown', () => {
    const tour = (open: boolean): React.ReactElement => inPopup(<OnboardingTour open={open} onClose={() => {}} />);
    const { rerender } = render(tour(false));
    expect(room()).toBeUndefined();

    rerender(tour(true));
    expect(screen.getByText('Welcome to Open Headers')).toBeTruthy();
    expect(room()).toBe('dialog');

    rerender(tour(false));
    expect(room()).toBeUndefined();
  });

  it('none of them marks the document in the side panel', async () => {
    render(
      <SurfaceProvider mode="sidepanel">
        <DebugNetworkPanel open onClose={() => {}} />
        <KeyboardShortcutsOverlay visible onClose={() => {}} />
      </SurfaceProvider>,
    );
    await waitFor(() => expect(screen.getByText('Debug Network')).toBeTruthy());

    expect(room()).toBeUndefined();
  });
});
