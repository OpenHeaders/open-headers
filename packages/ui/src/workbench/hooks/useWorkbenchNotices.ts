/**
 * useWorkbenchNotices — the standing notices the shell keeps in the
 * Notifications timeline and the footer. Each one gates itself off on a
 * host it does not apply to.
 */

import { useAppUpdateTask } from '@openheaders/ui/shared/background-tasks';
import {
  useAppUpdateNotification,
  useDesktopAppSuggestion,
  usePackageDataNotices,
  useSecretsStorageNotice,
  useSeedNotifications,
} from '@openheaders/ui/shared/notifications';
import { useGitHeadNotice } from './useGitHeadNotice';

export function useWorkbenchNotices(): void {
  // Host-reported app updates land in the Notifications timeline
  // (no-op on hosts without the getAppUpdate capability), and the
  // updater's busy phases drive the footer's background-task indicator.
  useAppUpdateNotification();
  useAppUpdateTask();
  useSeedNotifications();
  // Locked secrets storage (denied keychain / missing keyring) surfaces
  // as a standing suggestion with the relaunch remedy; the footer's
  // status pill carries the same fact as a red `secrets` row.
  useSecretsStorageNotice();
  // A Windows package says what became of the data a move from the
  // classic install handed over: taken in at this start, or left behind.
  usePackageDataNotices();
  // A consumed workspace's backend moved its checked-out branch between
  // two connects — one toast names the workspace and the branch.
  useGitHeadNotice();
  // Browser hosts without the companion desktop app get a standing
  // download suggestion; self-gates off on the desktop shell.
  useDesktopAppSuggestion();
}
