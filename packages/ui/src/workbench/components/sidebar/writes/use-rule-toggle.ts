/**
 * useRuleToggle — a rule switched on or off from its row, with a toast
 * where the write did not land.
 *
 * `maySwitch` is the answer the view read of the person's standing: the
 * switch is made only where it is yes.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { useRuleMutator } from '@openheaders/ui/shared/hooks/mutators/useRuleMutator';
import { App } from 'antd';

export function useRuleToggle(
  workspaceId: string | null,
  maySwitch: boolean,
): (ruleUid: string, enabled: boolean) => void {
  const { message } = App.useApp();
  const t = useT();
  const ruleMutator = useRuleMutator({ workspaceId, surfaceId: 'workbench' });
  return (ruleUid, enabled) => {
    if (!maySwitch) return;
    void ruleMutator.toggleRule(ruleUid, enabled).then((resp) => {
      if (!resp.ok) void message.error(t('workbench.sidebar.toast.toggleRuleFailed'));
    });
  };
}
