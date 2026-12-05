/**
 * FileOffersContext — hands the shell's answers about the workspace's
 * files to a multipart body's file cell, which a request's tab and a
 * saved example's both mount and neither writes for.
 *
 * Mounted by the workbench shell. A surface that mounts none gives its
 * file cells both writes.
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
