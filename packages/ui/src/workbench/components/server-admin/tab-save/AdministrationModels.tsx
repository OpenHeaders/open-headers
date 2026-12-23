/**
 * What the Administration tab holds above its pages, so it outlives a
 * move from one page to another: the three pages' models, each with its
 * draft, and the one Save over them.
 */

import type React from 'react';
import type { AdministrationSection } from '../../../types';
import { AccessModelProvider } from '../access/AccessModel';
import { MembersModelProvider } from '../members/MembersModel';
import { UsersModelProvider } from '../users/UsersModel';
import { AdministrationSaveProvider } from './AdministrationSave';
import type { TabSaveGate } from './held-draft';

const AdministrationModels: React.FC<
  TabSaveGate & {
    /** The page shown: a model reads its server once its own page is. */
    section: AdministrationSection;
    /** Whether the server's administration admits the reader, on a host that opens its pages. */
    admitted: boolean;
    children: React.ReactNode;
  }
> = ({ section, admitted, onDirtyChange, registerSaveRef, children }) => (
  <UsersModelProvider shown={section === 'users' && admitted}>
    <MembersModelProvider shown={section === 'members'}>
      <AccessModelProvider>
        <AdministrationSaveProvider admitted={admitted} onDirtyChange={onDirtyChange} registerSaveRef={registerSaveRef}>
          {children}
        </AdministrationSaveProvider>
      </AccessModelProvider>
    </MembersModelProvider>
  </UsersModelProvider>
);

export default AdministrationModels;
