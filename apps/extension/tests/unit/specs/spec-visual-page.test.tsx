// @vitest-environment jsdom
/**
 * A spec tab's Visual face — the text read as one page from what the
 * tab says of itself: the head and the sections with their rows, the
 * row of the caret's part open and no other, a row's press and a name
 * on it asking for the caret, a fold that holds until the caret reaches
 * another part, the strip's sections, one quiet sentence for a text no
 * page reads, and nothing read while the face does not show.
 */

import * as specCard from '@openheaders/ui/workbench/components/specs/spec-card';
import {
  __resetSpecLiveCaretsForTests,
  publishSpecLiveCaret,
} from '@openheaders/ui/workbench/components/specs/spec-live-caret';
import {
  __resetSpecLiveOutlinesForTests,
  publishSpecLiveOutline,
} from '@openheaders/ui/workbench/components/specs/spec-live-outline';
import { specLiveSource } from '@openheaders/ui/workbench/components/specs/spec-live-source';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import SpecVisualPage from '@openheaders/ui/workbench/components/specs/visual/SpecVisualPage';
import SpecVisualStrip from '@openheaders/ui/workbench/components/specs/visual/SpecVisualStrip';
import { useSpecVisual } from '@openheaders/ui/workbench/components/specs/visual/use-spec-visual';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';

const SPEC = 'spc00001';
const OLD_TEXT = 'asyncapi: 2.6.0\ninfo:\n  title: Old\n  version: 1.0.0\nchannels: {}\n';

function sayOutline(text = NOTE_TOPICS, behind = false): void {
  const groups = buildSpecOutlineGroups(text, 'asyncapi');
  if (groups === null) throw new Error('the fixture does not parse');
  publishSpecLiveOutline(SPEC, { groups, syntax: 'yaml', format: 'asyncapi', text, behind });
}

const sayCaret = (...chain: string[]) => act(() => publishSpecLiveCaret(SPEC, chain));

/** The face as the spec's tab mounts it: the strip and the page over one reading. */
const Face: React.FC<{ shown?: boolean; onReveal: (outlineKey: string) => void }> = ({ shown = true, onReveal }) => {
  const visual = useSpecVisual(SPEC, shown);
  if (visual === null) return null;
  return (
    <>
      <SpecVisualStrip sections={visual.page?.sections ?? []} focused={visual.chain[0] ?? null} onReveal={onReveal} />
      <SpecVisualPage visual={visual} fallbackTitle="Notes" onReveal={onReveal} />
    </>
  );
};

function renderFace(shown = true) {
  const onReveal = vi.fn<(outlineKey: string) => void>();
  render(<Face shown={shown} onReveal={onReveal} />);
  return onReveal;
}

function rowOf(outlineKey: string): HTMLElement {
  const row = screen.getAllByTestId('spec-visual-row').find((el) => el.getAttribute('data-part-key') === outlineKey);
  if (row === undefined) throw new Error(`the page has no row ${outlineKey}`);
  return row;
}

const openRows = (): Array<string | null> =>
  screen
    .getAllByTestId('spec-visual-row')
    .filter((row) => row.getAttribute('data-open') === 'true')
    .map((row) => row.getAttribute('data-part-key'));

const press = (outlineKey: string) => fireEvent.click(within(rowOf(outlineKey)).getByTestId('spec-visual-row-press'));

afterEach(() => {
  cleanup();
  __resetSpecLiveOutlinesForTests();
  __resetSpecLiveCaretsForTests();
  vi.restoreAllMocks();
});

describe('SpecVisualPage', () => {
  it('draws the head, then each section the text holds with its parts as rows', () => {
    sayOutline();
    renderFace();
    expect(screen.getByTestId('spec-visual-title').textContent).toBe('Note Topics');
    expect(screen.getByTestId('spec-visual').textContent).toContain('Live changes to notes.');
    expect(screen.getAllByTestId('spec-visual-section').map((section) => section.getAttribute('data-section'))).toEqual(
      ['servers', 'channels', 'operations', 'components'],
    );
    expect(screen.getAllByTestId('spec-visual-group').map((group) => group.getAttribute('data-group'))).toEqual([
      'components:schemas',
      'components:messages',
      'components:securitySchemes',
      'components:servers',
      'components:serverVariables',
      'components:parameters',
      'components:operationTraits',
      'components:tags',
    ]);
    expect(screen.getAllByTestId('spec-visual-row')).toHaveLength(16);
  });

  it('says on a folded row what its part is: direction, name, where it is reached, summary, what it names', () => {
    sayOutline();
    renderFace();
    const operation = within(rowOf('asyncOperation:onNoteEvent'));
    expect(operation.getByTestId('spec-visual-row-action').textContent).toBe('↓ Receive');
    expect(operation.getByTestId('spec-visual-row-name').textContent).toBe('onNoteEvent');
    expect(operation.getByTestId('spec-visual-row-place').textContent).toBe('notes/{noteId}/events');
    expect(operation.getByTestId('spec-visual-row-summary').textContent).toBe('A note changed');
    const channel = within(rowOf('channel:noteEvents'));
    expect(channel.getAllByTestId('spec-visual-row-relation').map((relation) => relation.textContent)).toEqual([
      '↓onNoteEvent',
    ]);
    expect(within(rowOf('server:production')).getByTestId('spec-visual-row-chip').textContent).toBe('MQTTS');
    expect(within(rowOf('server:development')).getByTestId('spec-card-ref').textContent).toBe('→ local');
  });

  it('opens no row while the caret is in the head, and the row of the caret’s part once it is in one', () => {
    sayOutline();
    renderFace();
    expect(openRows()).toEqual([]);
    expect(screen.queryByTestId('spec-visual-row-body')).toBeNull();

    sayCaret('operations', 'asyncOperation:onNoteEvent');
    expect(openRows()).toEqual(['asyncOperation:onNoteEvent']);
    const body = within(rowOf('asyncOperation:onNoteEvent')).getByTestId('spec-visual-row-body');
    expect(body.textContent).toContain('No message is listed, so every message of the channel applies.');

    // The caret in another part: that row opens and the first folds.
    sayCaret('components', 'components:messages', 'message:NoteEvent');
    expect(openRows()).toEqual(['message:NoteEvent']);
  });

  it('opens the channel’s row for a caret in one of its messages, and none for a caret on a group', () => {
    sayOutline();
    renderFace();
    sayCaret('channels', 'channel:noteCommands', 'channel:noteCommands:message:createNote');
    expect(openRows()).toEqual(['channel:noteCommands']);
    sayCaret('components', 'components:securitySchemes');
    expect(openRows()).toEqual([]);
  });

  it('asks for the caret at a folded row’s press, and opens the row when the caret arrives', () => {
    sayOutline();
    const onReveal = renderFace();
    press('server:production');
    expect(onReveal.mock.calls).toEqual([['server:production']]);
    expect(openRows()).toEqual([]);
    sayCaret('servers', 'server:production');
    expect(openRows()).toEqual(['server:production']);
  });

  it('folds the open row at its press with no ask, keeps it folded, and opens it again at the next press', () => {
    sayOutline();
    const onReveal = renderFace();
    sayCaret('servers', 'server:production');
    press('server:production');
    expect(openRows()).toEqual([]);
    expect(onReveal).not.toHaveBeenCalled();

    // The caret in another part and back: the fold was of the caret as it stood.
    sayCaret('servers', 'server:development');
    sayCaret('servers', 'server:production');
    expect(openRows()).toEqual(['server:production']);

    press('server:production');
    expect(openRows()).toEqual([]);
    press('server:production');
    expect(onReveal.mock.calls).toEqual([['server:production']]);
    expect(openRows()).toEqual(['server:production']);
  });

  it('leads to a part named on a row, and in an open row’s card, without the row’s own press', () => {
    sayOutline();
    const onReveal = renderFace();
    fireEvent.click(within(rowOf('channel:noteEvents')).getByText('onNoteEvent'));
    expect(onReveal.mock.calls).toEqual([['asyncOperation:onNoteEvent']]);

    sayCaret('operations', 'asyncOperation:sendCreateNote');
    const body = within(rowOf('asyncOperation:sendCreateNote')).getByTestId('spec-visual-row-body');
    fireEvent.click(within(body).getByText('noteCommands'));
    expect(onReveal.mock.calls[1]).toEqual(['channel:noteCommands']);
    expect(openRows()).toEqual(['asyncOperation:sendCreateNote']);
  });

  it('reads an open row’s card only, and reads the text once for the page and its cards', () => {
    sayOutline();
    const read = vi.spyOn(specCard, 'readSpecCardSource');
    const built = vi.spyOn(specCard, 'buildSpecCardOf');
    renderFace();
    expect(read).toHaveBeenCalledTimes(1);
    expect(built).not.toHaveBeenCalled();
    sayCaret('servers', 'server:production');
    expect(built.mock.calls.map(([, outlineKey]) => outlineKey)).toEqual(['server:production']);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('says one quiet sentence for a text no page reads', () => {
    sayOutline(OLD_TEXT);
    renderFace();
    expect(screen.getByTestId('spec-visual-none').textContent).toBe('Visual reads an AsyncAPI 3 document.');
    expect(screen.queryByTestId('spec-visual-row')).toBeNull();
    expect(screen.queryByTestId('spec-visual-strip-section')).toBeNull();
  });

  it('says so over a text that no longer parses, and keeps the page of the last text that did', () => {
    sayOutline(NOTE_TOPICS, true);
    renderFace();
    expect(screen.getByTestId('spec-visual-behind').textContent).toBe(
      'This text does not parse. The page is of the last text that did.',
    );
    expect(screen.getAllByTestId('spec-visual-row')).toHaveLength(16);
  });

  it('reads nothing while the face does not show', () => {
    sayOutline();
    const read = vi.spyOn(specCard, 'readSpecCardSource');
    renderFace(false);
    expect(read).not.toHaveBeenCalled();
    expect(screen.queryByTestId('spec-visual')).toBeNull();
  });
});

describe('what an open tab’s readers read from', () => {
  it('is one reading of a text for every reader of it, and a new one for the next text', () => {
    const groups = buildSpecOutlineGroups(NOTE_TOPICS, 'asyncapi');
    if (groups === null) throw new Error('the fixture does not parse');
    const read = vi.spyOn(specCard, 'readSpecCardSource');
    const said = { groups, syntax: 'yaml', format: 'asyncapi', text: NOTE_TOPICS, behind: false } as const;
    const first = specLiveSource(said);
    // The same text said again, as a tab says it when its text stops parsing.
    expect(specLiveSource({ ...said, behind: true })).toBe(first);
    expect(read).toHaveBeenCalledTimes(1);
    const next = buildSpecOutlineGroups(NOTE_TOPICS, 'asyncapi');
    if (next === null) throw new Error('the fixture does not parse');
    expect(specLiveSource({ ...said, groups: next })).not.toBe(first);
    expect(read).toHaveBeenCalledTimes(2);
  });
});

describe('SpecVisualStrip', () => {
  const sections = () => screen.getAllByTestId('spec-visual-strip-section');

  it('lists the page’s sections, each with how many parts it holds', () => {
    sayOutline();
    renderFace();
    expect(sections().map((section) => section.textContent)).toEqual([
      'Servers2',
      'Channels3',
      'Operations2',
      'Components9',
    ]);
  });

  it('asks for the caret on a section at its press, and marks the section the caret is in', () => {
    sayOutline();
    const onReveal = renderFace();
    expect(sections().filter((section) => section.getAttribute('aria-current') === 'true')).toEqual([]);
    fireEvent.click(sections()[1]);
    expect(onReveal.mock.calls).toEqual([['channels']]);
    sayCaret('channels', 'channel:noteEvents');
    expect(
      sections()
        .filter((section) => section.getAttribute('aria-current') === 'true')
        .map((section) => section.getAttribute('data-section')),
    ).toEqual(['channels']);
  });
});
