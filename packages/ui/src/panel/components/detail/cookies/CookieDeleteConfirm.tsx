/**
 * The question a jar cookie's bin asks before it deletes — the panel's
 * small question (`ConfirmPopover`) anchored to the bin itself, the same
 * on every surface that lists a jar cookie (a request's Cookies tab,
 * Storage → Cookies).
 *
 * The bin lives in a row's hover actions: the wrapper says when the
 * question is open, so the row keeps those actions under it.
 *
 * The question closes at the first scroll of a list its bin sits in. It
 * holds nothing typed, and one left open would ride off with its row or
 * stand beside another row's bin.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ConfirmPopover } from '../../ConfirmPopover';

interface Props {
  /** The cookie's name — the question names what goes. */
  name: string;
  onConfirm: () => void;
  /** The bin. */
  children: ReactNode;
}

export function CookieDeleteConfirm({ name, onConfirm, children }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const binRef = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const onScroll = (event: Event): void => {
      const bin = binRef.current;
      if (bin !== null && event.target instanceof Node && event.target.contains(bin)) setOpen(false);
    };
    window.addEventListener('scroll', onScroll, true);
    return () => window.removeEventListener('scroll', onScroll, true);
  }, [open]);
  return (
    <span ref={binRef} className="dt-cookie-delete-trigger" data-open={open || undefined}>
      <ConfirmPopover
        title={t('panel.inspector.cookies.confirmDelete.title', { name })}
        description={t('panel.inspector.cookies.confirmDelete.content')}
        okText={t('panel.inspector.cookies.confirmDelete.ok')}
        className="dt-cookie-delete-confirm"
        open={open}
        onOpenChange={setOpen}
        onConfirm={onConfirm}
      >
        {children}
      </ConfirmPopover>
    </span>
  );
}
