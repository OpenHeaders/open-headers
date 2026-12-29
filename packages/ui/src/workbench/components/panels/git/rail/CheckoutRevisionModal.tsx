/**
 * CheckoutRevisionModal — the branch popup's "Checkout Tag or
 * Revision…": the ref picker's shape — a search box over the refs as
 * rows, tags first — with a Checkout button, since a commit's hash has
 * no row until it is typed. A press on a row checks that ref out. Enter
 * and the button take what was typed: the ref of that exact name (a
 * branch before a tag, as a checkout reads a name), else the commit
 * whose hash starts so. Text that is neither says so and sends nothing.
 */

import type { WorkspaceTreeRefWire } from '@openheaders/core/bridge';
import { Input, Modal, theme } from 'antd';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import RefPickerRow from '../RefPickerRow';
import { commitHashStart } from '../short-sha';
import type { RefTreeSelection } from './ref-row-menu';

export interface CheckoutRevisionModalProps {
  open: boolean;
  refs: readonly WorkspaceTreeRefWire[];
  /** The checked-out branch — it is where the person already is, so it has no row. */
  currentRef: string | null;
  onClose: () => void;
  onCheckoutRef: (ref: RefTreeSelection) => void;
  /** A commit by the start of its hash, as typed. */
  onCheckoutCommit: (hashStart: string) => void;
}

type RefKind = WorkspaceTreeRefWire['kind'];

/** The rows' order: what the dialog is named for first. */
const LISTED: readonly RefKind[] = ['tag', 'local', 'remote'];
/** Which ref a typed name means when two kinds share it. */
const NAMED: readonly RefKind[] = ['local', 'tag', 'remote'];
/** A clone can hold thousands of refs: the list shows the first of what matches, and typing narrows it. */
const MAX_ROWS = 100;

const CheckoutRevisionModal: React.FC<CheckoutRevisionModalProps> = ({
  open,
  refs,
  currentRef,
  onClose,
  onCheckoutRef,
  onCheckoutCommit,
}) => {
  const t = useT();
  const { token } = theme.useToken();
  const [text, setText] = useState('');
  const [missed, setMissed] = useState(false);

  useEffect(() => {
    if (!open) return;
    setText('');
    setMissed(false);
  }, [open]);

  const typed = text.trim();
  const hashStart = commitHashStart(typed);

  const rows = useMemo(() => {
    const needle = typed.toLowerCase();
    const matching = refs.filter(
      (ref) =>
        !(ref.kind === 'local' && ref.name === currentRef) &&
        (needle.length === 0 || ref.name.toLowerCase().includes(needle)),
    );
    return LISTED.flatMap((kind) => matching.filter((ref) => ref.kind === kind)).slice(0, MAX_ROWS);
  }, [refs, currentRef, typed]);

  const pickRef = (ref: RefTreeSelection): void => {
    onClose();
    onCheckoutRef(ref);
  };
  const pickCommit = (start: string): void => {
    onClose();
    onCheckoutCommit(start);
  };

  const submit = (): void => {
    if (typed.length === 0) return;
    const named = NAMED.map((kind) => refs.find((ref) => ref.kind === kind && ref.name === typed)).find(
      (ref) => ref !== undefined,
    );
    if (named !== undefined) pickRef({ name: named.name, kind: named.kind });
    else if (hashStart !== null) pickCommit(hashStart);
    else setMissed(true);
  };

  return (
    <Modal
      open={open}
      title={t('workbench.gitBranch.checkoutRevision.title')}
      okText={t('workbench.gitLog.refMenu.checkout')}
      cancelText={t('workbench.gitLog.createBranch.cancel')}
      okButtonProps={{ disabled: typed.length === 0, 'data-testid': 'git-checkout-revision-ok' }}
      onOk={submit}
      onCancel={onClose}
      width={420}
      centered
      destroyOnHidden
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4 }}>
        <Input
          value={text}
          status={missed ? 'error' : undefined}
          onChange={(event) => {
            setText(event.target.value);
            setMissed(false);
          }}
          onPressEnter={submit}
          placeholder={t('workbench.gitLog.goTo.placeholder')}
          autoFocus
          data-testid="git-checkout-revision-input"
        />
        {missed && (
          <div style={{ fontSize: 12, color: token.colorError }} data-testid="git-checkout-revision-miss">
            {t('workbench.gitLog.goTo.notFound')}
          </div>
        )}
        <div style={{ maxHeight: 260, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
          {hashStart !== null && (
            <RefPickerRow
              kind="commit"
              name={hashStart}
              onPick={() => pickCommit(hashStart)}
              testid="git-checkout-revision-commit"
            />
          )}
          {rows.map((ref) => (
            <RefPickerRow
              key={`${ref.kind}:${ref.name}`}
              kind={ref.kind}
              name={ref.name}
              onPick={() => pickRef({ name: ref.name, kind: ref.kind })}
              testid="git-checkout-revision-ref"
            />
          ))}
        </div>
      </div>
    </Modal>
  );
};

export default CheckoutRevisionModal;
