/**
 * useCategoryVisibility — the render-time signals a category's `when`
 * is asked with, read once for the shell's nav and for a group's landing
 * page so the two never disagree on which pages exist.
 */

import { useMemo } from 'react';
import { useServerAdminStatus } from '../components/server-admin/use-server-admin-status';
import type { CategoryVisibilityContext } from './types';

export function useCategoryVisibility(): CategoryVisibilityContext {
  const daemonAdmin = useServerAdminStatus();
  return useMemo(() => ({ daemonAdmin }), [daemonAdmin]);
}
