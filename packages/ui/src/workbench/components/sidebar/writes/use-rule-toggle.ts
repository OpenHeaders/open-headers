/**
 * useRuleToggle — a rule switched on or off from its row, with a toast
 * where the write did not land.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { useRuleMutator } from '@openheaders/ui/shared/hooks/mutators/useRuleMutator';
import { App } from 'antd';

export function useRuleToggle(workspaceId: string | null): (ruleUid: string, enabled: boolean) => void {
  const { message } = App.useApp();
  const t = useT();
  const ruleMutator = useRuleMutator({ workspaceId, surfaceId: 'workbench' });
  return (ruleUid, enabled) => {
    void ruleMutator.toggleRule(ruleUid, enabled).then((resp) => {
      if (!resp.ok) void message.error(t('workbench.sidebar.toast.toggleRuleFailed'));
    });
  };
}
