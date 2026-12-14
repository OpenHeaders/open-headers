/**
 * useCategoryVisibility — the render-time signals a category's `when`
 * is asked with, read once for the shell's nav and for a group's landing
 * page so the two never disagree on which pages exist.
 */

import { useServerSpeaksFor } from '@openheaders/ui/shared/permissions/useServerSpeaksFor';
import { useMemo } from 'react';
import { useServerAdminStatus } from '../components/server-admin/use-server-admin-status';
import { useWorkbenchEditingScopeWorkspaceId } from '../hooks/EditingScopeWorkspaceContext';
import type { CategoryVisibilityContext } from './types';

export function useCategoryVisibility(): CategoryVisibilityContext {
  const daemonAdmin = useServerAdminStatus();
  const serverSpeaksForWorkspace = useServerSpeaksFor(useWorkbenchEditingScopeWorkspaceId());
  return useMemo(() => ({ daemonAdmin, serverSpeaksForWorkspace }), [daemonAdmin, serverSpeaksForWorkspace]);
}
