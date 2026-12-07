import type React from 'react';
import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState } from 'react';

/** Hands the room back. */
type Release = () => void;

interface PopupRoom {
  /** Keeps the window at a dialog's height until the release is called. */
  holdDialogRoom: () => Release;
}

const PopupRoomContext = createContext<PopupRoom | null>(null);

/**
 * The action popup's window is as tall as the home, and as tall as a
 * dialog while one is open: the stylesheet reads `data-popup-room` on
 * the document and the browser's popup follows the document's height.
 * Mounted by the popup's entry alone — where it is absent (the side
 * panel) a dialog asks for room and nothing answers.
 */
export const PopupRoomProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const room = useMemo<PopupRoom>(() => {
    let held = 0;
    return {
      holdDialogRoom: () => {
        held += 1;
        document.documentElement.dataset.popupRoom = 'dialog';
        return () => {
          held -= 1;
          if (held === 0) delete document.documentElement.dataset.popupRoom;
        };
      },
    };
  }, []);
  return <PopupRoomContext.Provider value={room}>{children}</PopupRoomContext.Provider>;
};

/** A dialog's room while it is open. Set before the paint that shows the dialog. */
export function usePopupDialogRoom(open: boolean): void {
  const room = useContext(PopupRoomContext);
  useLayoutEffect(() => (open && room ? room.holdDialogRoom() : undefined), [open, room]);
}

/**
 * The room of a dialog that leaves with an animation: kept from its
 * opening until the returned callback says it has left, so it is not
 * laid out again in the shorter window while it fades.
 */
export function usePopupModalRoom(open: boolean): () => void {
  const [left, setLeft] = useState(!open);
  if (open && left) setLeft(false);
  usePopupDialogRoom(!left);
  return useCallback(() => setLeft(true), []);
}
