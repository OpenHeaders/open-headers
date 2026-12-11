/**
 * The Add cookie form's paste row — a `Set-Cookie` or `Cookie` header,
 * or the code that writes, prints or sends a cookie, pasted here fills
 * the fields below it.
 *
 * It must never read as the form's first field: it is a shortcut, set
 * apart by a dashed outline and the fill glyph, with a caption that is
 * ALWAYS there — idle it says the row is optional and what it does,
 * after a paste it says what was read and offers Undo, on text it
 * can't use it says why. One line that changes its words, Undo drawn
 * as part of it, so a paste leaves the fields below where they were;
 * only words too long for the line (a name that an existing cookie
 * holds, attributes the form ignores) take a second one. What Save will
 * do with the cookie — that its expiry is already past, say — is the
 * form's to say, beside Save. The same glyph then marks each field the
 * paste filled (the form mounts it on the labels).
 *
 * Reading is a transform, never a write: nothing reaches the jar until
 * Save, so the fill happens on the paste itself (or Enter on typed
 * text) with no confirm step, replacing whatever the form held. The way
 * back is per field (the form's label marks) and, here, all at once —
 * for as long as something the paste changed is still in the form.
 *
 * The row reads the text and hands the one cookie on; the form fills
 * itself from it. A name and value that named a cookie the jar holds
 * filled the rest of the form from that cookie, and the caption says so.
 *
 * Text holding SEVERAL cookies fills nothing: where the host takes a
 * batch (`onList`) it becomes the form's checklist, otherwise the
 * caption says to paste one at a time.
 *
 * A paste can hold lines or statements that could not be read beside
 * ones that could: what was read fills the form or the checklist, and
 * the caption counts the rest.
 *
 * Text the row could not use stays in it to be mended. It keeps its
 * line breaks there — the one line shows a mark for each (see
 * `cookie-paste-one-line`) — so what Enter reads after an edit is still
 * the text that was pasted, mended, and not its lines run together.
 */

import { CheckOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Input } from 'antd';
import { useState } from 'react';
import type { CookiePasteFill } from '../../../data/cookies/cookie-paste';
import type { PastedCookie } from '../../../data/cookies/cookie-paste-model';
import { editOnOneLine, showOnOneLine, withPlainLineBreaks } from '../../../data/cookies/cookie-paste-one-line';
import { readCookiePaste } from '../../../data/cookies/cookie-paste-read';
import { CookiePasteInfo } from './CookieEditFieldInfo';

type PasteFailure = { kind: 'several'; count: number } | { kind: 'unreadable' };

interface CookiePasteFieldProps {
  /** The fill still standing in the form — `null` once nothing it
   *  changed is left. */
  fill: CookiePasteFill | null;
  /** The one cookie a paste held. */
  onPasted: (cookie: PastedCookie) => void;
  onUndo: () => void;
  disabled: boolean;
  /** How many cookies the form's checklist currently holds, `null` when
   *  the form is a single cookie. */
  listed: number | null;
  /** Enter the checklist with these cookies, or leave it with `null`.
   *  Absent on a host that takes no batch. */
  onList?: (cookies: readonly PastedCookie[] | null) => void;
}

export function CookiePasteField({ fill, onPasted, onUndo, disabled, listed, onList }: CookiePasteFieldProps) {
  const t = useT();
  const [text, setText] = useState('');
  const [failure, setFailure] = useState<PasteFailure | null>(null);
  // How many lines or statements of the paste now showing were not read.
  const [unread, setUnread] = useState(0);

  const read = (raw: string): void => {
    if (raw.trim() === '') return;
    const { cookies, unread: notRead } = readCookiePaste(raw, Date.now());
    if (cookies.length > 1 && onList !== undefined) {
      setText('');
      setFailure(null);
      setUnread(notRead);
      onList(cookies);
      return;
    }
    if (cookies.length !== 1) {
      setText(withPlainLineBreaks(raw));
      setFailure(cookies.length === 0 ? { kind: 'unreadable' } : { kind: 'several', count: cookies.length });
      return;
    }
    setText('');
    setFailure(null);
    setUnread(notRead);
    onList?.(null);
    onPasted(cookies[0]);
  };

  const placeholder = t('panel.inspector.cookies.edit.paste.placeholder');
  const notReadNote = unread > 0 ? t('panel.inspector.cookies.edit.paste.unread', { count: unread }) : '';
  const undo = (label: string, run: () => void) => (
    <Button type="link" size="small" disabled={disabled} onClick={run}>
      {label}
    </Button>
  );

  return (
    <div className="dt-cookie-paste">
      <Input
        size="small"
        className="dt-cookie-paste-input"
        prefix={<ThunderboltOutlined />}
        value={showOnOneLine(text)}
        placeholder={placeholder}
        aria-label={placeholder}
        disabled={disabled}
        allowClear
        status={failure !== null ? 'error' : undefined}
        onChange={(e) => {
          setText(editOnOneLine(text, e.target.value));
          setFailure(null);
        }}
        onPaste={(e) => {
          e.preventDefault();
          read(e.clipboardData.getData('text'));
        }}
        onPressEnter={() => read(text)}
      />
      {failure !== null ? (
        <div className="dt-cookie-paste-status dt-cookie-paste-status--error">
          <span>
            {failure.kind === 'several'
              ? t('panel.inspector.cookies.edit.paste.several', { count: failure.count })
              : t('panel.inspector.cookies.edit.paste.unreadable')}
            <CookiePasteInfo />
          </span>
        </div>
      ) : listed !== null ? (
        <div className="dt-cookie-paste-status dt-cookie-paste-status--done">
          <span>
            <CheckOutlined />
            {[t('panel.inspector.cookies.edit.paste.listed', { count: listed }), notReadNote]
              .filter(Boolean)
              .join(' · ')}
          </span>
          {undo(t('panel.inspector.cookies.edit.paste.undo'), () => onList?.(null))}
        </div>
      ) : fill !== null ? (
        <div className="dt-cookie-paste-status dt-cookie-paste-status--done">
          <span>
            <CheckOutlined />
            {[
              fill.whole
                ? t('panel.inspector.cookies.edit.paste.filledWhole')
                : t('panel.inspector.cookies.edit.paste.filledPair'),
              fill.adopted ? t('panel.inspector.cookies.edit.paste.restFromHeld') : '',
              fill.ignored.length > 0
                ? t('panel.inspector.cookies.edit.paste.ignored', { list: fill.ignored.join(', ') })
                : '',
              notReadNote,
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
          {undo(t('panel.inspector.cookies.edit.paste.undoAll'), onUndo)}
        </div>
      ) : (
        <div className="dt-cookie-paste-status">
          <span>
            {t('panel.inspector.cookies.edit.paste.hint')}
            <CookiePasteInfo />
          </span>
        </div>
      )}
    </div>
  );
}
