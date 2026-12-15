/**
 * A version as a spec's text declares it — the numbers a reader needs
 * to say it and to tell one generation of a language from another.
 */

export interface SpecVersion {
  major: number;
  /** Null where the declaration gives one number: `proto3`, an edition's year. */
  minor: number | null;
  /** A Protobuf edition: its year stands in `major`. */
  edition: boolean;
}

const LEADING_NUMBERS = /^(\d+)(?:\.(\d+))?/;

/** The version a declaration's text leads with — `3.2.0` is 3.2; null for a text that leads with no number. */
export function numberedSpecVersion(declaration: string): SpecVersion | null {
  const numbers = LEADING_NUMBERS.exec(declaration.trim());
  if (numbers === null) return null;
  return { major: Number(numbers[1]), minor: numbers[2] === undefined ? null : Number(numbers[2]), edition: false };
}

/** A version as it is said beside its language's name: `3.2`, `2.0`, `3`, `2023`. */
export function specVersionText(version: SpecVersion): string {
  return version.minor === null ? String(version.major) : `${version.major}.${version.minor}`;
}

/**
 * Whether a version is the one these two numbers say or a newer one. A
 * version that gives one number is the oldest of that number's: `3` is
 * not yet 3.2.
 */
export function specVersionAtLeast(version: SpecVersion, major: number, minor: number): boolean {
  return version.major > major || (version.major === major && version.minor !== null && version.minor >= minor);
}

export function sameSpecVersion(a: SpecVersion | null, b: SpecVersion | null): boolean {
  if (a === null || b === null) return a === b;
  return a.major === b.major && a.minor === b.minor && a.edition === b.edition;
}

/** Whether a version is older than every version this number leads: `2.0` is before 3. */
export function specVersionBefore(version: SpecVersion, major: number): boolean {
  return version.major < major;
}
