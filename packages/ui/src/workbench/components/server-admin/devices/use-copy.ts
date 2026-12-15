/** One value put on the clipboard, with the line that says it was. */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { App as AntApp } from 'antd';

export function useCopy(): (value: string) => void {
  const t = useT();
  const { message } = AntApp.useApp();
  return (value) => {
    navigator.clipboard.writeText(value).then(
      () => message.success(t('shared.toast.copiedToClipboard')),
      () => message.error(t('shared.toast.copyFailed')),
    );
  };
}
