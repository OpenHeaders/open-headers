/**
 * "Add to Mock" on a spec's tab (the mocks plan — the bridges): a button
 * of its own among the header's, and the window a press on it opens —
 * the spec's operations as the routes of a mock.
 *
 * The spec's name keeps its room: where the header has none left for
 * the button beside it, the button is not drawn and its press is handed
 * to the tab, which sets it as a row of the header's menu.
 *
 * It is offered to whoever may make a mock and write its routes, and to
 * nobody else; the window stands only while that answer does.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { pressOffered } from '@openheaders/ui/shared/permissions/press-acts';
import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { Button, Tooltip } from 'antd';
import type React from 'react';
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { useNameKeepsRoom } from '../shell/use-name-keeps-room';
import AddSpecToMockModal from './AddSpecToMockModal';

interface AddSpecToMockButtonProps {
  workspaceId: string | null;
  /** The spec's name: what a new mock is called until the person writes another. */
  specName: string;
  /** Saved canonical root-file source — never the live editor buffer. */
  content: string;
  /** The editor buffer has unsaved changes. */
  editorDirty: boolean;
  /** The spec's name in the header, which the button gives its room to. */
  nameRef: RefObject<HTMLElement | null>;
  /** Told the press while the button is not drawn for want of room, and `null` while it is drawn or not offered. */
  onFolded: (press: (() => void) | null) => void;
  /** Show the mock's tab at a route; absent where this surface opens none. */
  onOpenMock?: (uid: string, name: string, autoRename?: boolean, routeUid?: string) => void;
}

const AddSpecToMockButton: React.FC<AddSpecToMockButtonProps> = ({
  workspaceId,
  specName,
  content,
  editorDirty,
  nameRef,
  onFolded,
  onOpenMock,
}) => {
  const t = useT();
  const mayAdd = pressOffered(useHeldActs(workspaceId), 'mock.create');
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const fits = useNameKeepsRoom(nameRef, buttonRef);
  const press = useCallback(() => setOpen(true), []);

  useEffect(() => {
    if (!mayAdd) setOpen(false);
  }, [mayAdd]);

  const folded = mayAdd && !fits;
  useEffect(() => {
    onFolded(folded ? press : null);
    return () => onFolded(null);
  }, [folded, press, onFolded]);

  if (!mayAdd) return null;

  return (
    <>
      {fits && (
        <Tooltip title={open ? undefined : t('workbench.editors.mock.fromSpec.hover')} placement="bottom">
          <Button ref={buttonRef} size="small" onClick={press} style={{ fontSize: 11 }} data-testid="spec-add-to-mock">
            {t('workbench.editors.mock.fromExchange.button')}
          </Button>
        </Tooltip>
      )}
      <AddSpecToMockModal
        open={open}
        workspaceId={workspaceId}
        specName={specName}
        content={content}
        editorDirty={editorDirty}
        mayAdd={mayAdd}
        onCancel={() => setOpen(false)}
        onOpenMock={onOpenMock}
      />
    </>
  );
};

export default AddSpecToMockButton;
