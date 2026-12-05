/**
 * The question a jar cookie's bin asks before it deletes — a small
 * popover anchored to the bin itself, the same on every surface that
 * lists a jar cookie (a request's Cookies tab, Storage → Cookies).
 *
 * The bin lives in a row's hover actions: the wrapper says when the
 * question is open, so the row keeps those actions under it.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Popconfirm } from 'antd';
import { type ReactNode, useState } from 'react';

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
  return (
    <span className="dt-cookie-delete-trigger" data-open={open || undefined}>
      <Popconfirm
        open={open}
        onOpenChange={setOpen}
        title={t('panel.inspector.cookies.confirmDelete.title', { name })}
        description={t('panel.inspector.cookies.confirmDelete.content')}
        okText={t('panel.inspector.cookies.confirmDelete.ok')}
        okButtonProps={{ danger: true }}
        cancelText={t('shared.action.cancel')}
        placement="bottomRight"
        classNames={{ root: 'dt-cookie-delete-confirm' }}
        onConfirm={onConfirm}
      >
        {children}
      </Popconfirm>
    </span>
  );
}
