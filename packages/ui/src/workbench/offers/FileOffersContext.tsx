/**
 * FileOffersContext — hands the shell's answers about the workspace's
 * files to a multipart body's file cell, which a request's tab and a
 * saved example's both mount and neither writes for, and to the Files
 * rows of Settings.
 *
 * Mounted by the workbench shell and by the DevTools panel's app. A
 * surface that mounts none gives its file controls every write.
 */

import type React from 'react';
import { createContext, useContext } from 'react';
import { EVERY_FILE_OFFER, type FileOffers } from './file-offers';

const FileOffersContext = createContext<FileOffers>(EVERY_FILE_OFFER);

export const FileOffersProvider: React.FC<{
  offers: FileOffers;
  children: React.ReactNode;
}> = ({ offers, children }) => <FileOffersContext.Provider value={offers}>{children}</FileOffersContext.Provider>;

export function useFileOffers(): FileOffers {
  return useContext(FileOffersContext);
}
