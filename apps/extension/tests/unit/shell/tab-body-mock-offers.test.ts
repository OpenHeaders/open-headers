/**
 * The tab body's hand-over to a mock's tab, read by a parse of the mount:
 * every `MockEditorTab` the tab body mounts is handed, as what the
 * workspace's server answers the person, the shell's own answer
 * (`editorOffers.mockAtServer`) and nothing worked out on the way.
 *
 * No page drives this hand-over: a mock runs at no server a driven page
 * can reach, so the mount is held here.
 */

import { describe, expect, it } from 'vitest';
import { handedByTheTabBody } from '../../helpers/tab-body-mounts';

describe('the tab body’s mount of a mock’s tab', () => {
  it('hands it the shell’s answer about the workspace’s server, as it came', () => {
    expect(handedByTheTabBody('MockEditorTab', 'serverRunOffers')).toEqual(['editorOffers.mockAtServer']);
  });

  it('is read by a parse that finds what a mount is handed', () => {
    expect(handedByTheTabBody('MockEditorTab', 'mockUid')).toEqual(['tab.mockUid']);
    expect(handedByTheTabBody('MockEditorTab', 'noSuchInput')).toEqual([null]);
  });
});
