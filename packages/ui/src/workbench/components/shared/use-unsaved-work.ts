/**
 * What a request's editor tells its shell while no collection holds the
 * request yet: it is unsaved whatever the form holds, and it holds no
 * work until something is typed or it is renamed — so the tab of one
 * just opened closes unasked.
 */

import { useState } from 'react';

export interface UnsavedWork {
  isDirty: boolean;
  nothingTyped: boolean;
}

export function useUnsavedWork(unsaved: boolean, name: string, formDirty: boolean): UnsavedWork {
  const [openingName] = useState(name);
  return {
    isDirty: unsaved || formDirty,
    nothingTyped: unsaved && !formDirty && name === openingName,
  };
}
