/**
 * The letters of the fields a worded press of a spec's page makes at a
 * foot: the one a new name is typed in, and the list a reusable part is
 * picked from — said once for the feet that have them.
 */

import type React from 'react';
import { SPEC_SMALL } from '../../panels/spec-preview/spec-card-sizes';

const MONO = "'SF Mono', 'Fira Code', monospace";

/** The field a new entry's name is typed in: in the letters of the names beside it. */
export const ENTRY_FIELD_STYLE: React.CSSProperties = { fontFamily: MONO, fontSize: SPEC_SMALL, fontWeight: 400 };

/** The list a reusable part is picked from: in the letters of the press it opens from. */
export const OFFER_LIST_STYLE: React.CSSProperties = { fontSize: SPEC_SMALL, minWidth: '16ch' };
