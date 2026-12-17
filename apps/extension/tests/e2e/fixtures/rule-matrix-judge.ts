/**
 * Says of each request of the rule matrix whether what came of it is right:
 * what the page was told and the server got, what the browser took by the same
 * conditions, and how often the popup counts the rule.
 */

import { appendFileSync } from 'node:fs';
import {
  type Cell,
  differenceOf,
  type Facts,
  factsOf,
  knownLimit,
  type Mode,
  type Probe,
  plainFacts,
} from './rule-matrix-cells';
import type { Told } from './rule-matrix-rig';

/** One request, judged. */
export interface Row {
  id: string;
  group: string;
  variant: string;
  condition: string;
  how: string;
  from: string;
  when: string;
  mode: Mode;
  probe: number;
  isTaken: boolean;
  /** `ran`, `plain`, or `other`: then the note says what it was. */
  effect: string;
  isRight: boolean;
  /** Whether the browser agrees on the conditions, where it was asked. */
  isJudgedRight?: boolean;
  count?: number;
  isCountRight?: boolean;
  /** Why the request is known to be out of the rule's reach. */
  limit?: string;
  note?: string;
}

/** Of what a rule makes of a request, what the server can tell. */
function onServerAlone(facts: Facts): Facts {
  const { failed, held, status, said, echoed, type, flag, made, messages, ...atServer } = facts;
  return atServer;
}

/** What a request is to look like, where the rule takes it and where it does not. */
function expectedOf(cell: Cell, { item, isTaken }: Probe): { plain: Facts; ran: Facts; right: Facts } {
  const plain = plainFacts(item);
  const { changed: makes, changedByReply } = cell.variant;
  const changed = (cell.isOfReply ? (changedByReply ?? makes) : makes)(plain, item.how);
  const ran = item.when === 'leaving' ? onServerAlone(changed) : changed;
  return { plain, ran, right: isTaken ? ran : plain };
}

/** Whether the rule ran on the request, whatever it was to do. */
export function effectOf(cell: Cell, probe: Probe, told: Pick<Told, 'seen' | 'log'>): { effect: string; note: string } {
  const { plain, ran, right } = expectedOf(cell, probe);
  const facts = factsOf(probe.item, told.seen[probe.item.key], told.log[probe.item.key] ?? []);
  const effect = differenceOf(ran, facts) === '' ? 'ran' : differenceOf(plain, facts) === '' ? 'plain' : 'other';
  return { effect, note: differenceOf(right, facts) };
}

function doesBrowserAgree({ item, meets }: Probe, told: Told): boolean {
  const took =
    told.seen[item.key]?.headers?.judge === 'yes' ||
    (told.log[item.key] ?? []).some((arrival) => arrival.headers['x-judge'] === 'yes');
  return took === meets;
}

/** How often the popup is to count the cell's rule in `mode`. */
export function countDue(cell: Cell, mode: Mode): number {
  return cell.probes.filter((probe) => probe.isTaken).length === 0 || knownLimit(cell, mode)
    ? 0
    : cell.probes.filter((probe) => probe.isTaken).length;
}

/** `countOf` is absent where the page is gone and its counts with it. */
export function rowsOf(
  cells: readonly Cell[],
  mode: Mode,
  told: Told,
  countOf: ((cell: Cell) => number) | undefined,
): Row[] {
  return cells.flatMap((cell) =>
    cell.probes.map((probe, at): Row => {
      const { effect, note } = effectOf(cell, probe, told);
      const isRight = effect === (probe.isTaken ? 'ran' : 'plain');
      const limit = probe.isTaken ? knownLimit(cell, mode) : undefined;
      const isJudged = cell.judge !== undefined && (told.log[probe.item.key] ?? []).length > 0;
      // The rule's count is one number for all its requests: said once.
      const count = at === 0 ? countOf?.(cell) : undefined;
      return {
        id: cell.id,
        group: cell.group,
        variant: cell.variant.name,
        condition: cell.condition,
        how: cell.how,
        from: cell.from,
        when: cell.when,
        mode,
        probe: at,
        isTaken: probe.isTaken,
        effect,
        isRight,
        ...(isJudged ? { isJudgedRight: doesBrowserAgree(probe, told) } : {}),
        ...(count === undefined ? {} : { count, isCountRight: count === countDue(cell, mode) }),
        ...(limit ? { limit } : {}),
        ...(isRight ? {} : { note }),
      };
    }),
  );
}

/** Every row that is not right and not known to be out of reach, as a line. */
export function faults(rows: readonly Row[]): string[] {
  return rows.flatMap((row) => {
    const said: string[] = [];
    if (row.isJudgedRight === false) said.push('THE TABLE IS WRONG, says the browser');
    if (!row.isRight && !row.limit) said.push(`${row.effect} (${row.note})`);
    if (row.isCountRight === false) said.push(`counted ${row.count}`);
    return said.length > 0 ? [`${row.mode} · ${row.id} · ${row.probe}: ${said.join(', ')}`] : [];
  });
}

/** Adds the rows to the file named by `OH_MATRIX_OUT`, for a table of two builds. */
export function writeDown(rows: readonly Row[]): void {
  const file = process.env.OH_MATRIX_OUT;
  if (file) appendFileSync(file, rows.map((row) => `${JSON.stringify(row)}\n`).join(''));
}
