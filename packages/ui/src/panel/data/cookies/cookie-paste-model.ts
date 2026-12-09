/**
 * What a pasted text is read into for the Add cookie form — the shapes
 * every reader hands on and the form side takes.
 */

/** The attributes a paste states for one cookie. One left out lands on
 *  its spec default — except Domain, where "left out" keeps the host
 *  the form already names. */
export interface StatedCookie {
  domain?: string;
  /** The cookie stays host-only even though a domain is named — an
   *  object can say both, a `Set-Cookie` line cannot. */
  hostOnly?: boolean;
  path?: string;
  /** Unix seconds. `undefined` ⇒ session cookie. */
  expirationDate?: number;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: string;
}

export interface PastedCookie {
  name: string;
  value: string;
  /** Everything the form takes from a paste that states the whole
   *  cookie. Absent for a bare name and value. */
  stated?: StatedCookie;
  /** What the paste carried that the form has no use for (or couldn't
   *  read), as written. */
  ignored: string[];
}

/**
 * What one reader made of a text. Cookies stay grouped by the line,
 * statement or object that stated them — the unit a paste is trusted
 * or refused by — and `unread` counts the ones that stated a cookie
 * the reader could not read.
 */
export interface PasteGroups {
  groups: PastedCookie[][];
  unread: number;
}

/** The cookies a paste holds, and how many of its lines or statements
 *  could not be read. */
export interface PasteReading {
  cookies: PastedCookie[];
  unread: number;
}
