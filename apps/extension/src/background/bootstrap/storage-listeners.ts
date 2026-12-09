import { storage } from '@utils/browser-api';
import { getActiveWorkspaceId } from '../modules/workspace/workspace-store';
import { debouncedUpdateBadge } from './badge-update';

interface InstallStorageListenersOpts {
  isExtensionInitialized: () => boolean;
}

export function installStorageListeners({ isExtensionInitialized }: InstallStorageListenersOpts): void {
  storage.onChanged.addListener((changes: { [key: string]: chrome.storage.StorageChange }, area: string) => {
    if (area !== 'local' || !isExtensionInitialized()) return;
    const activeKey = `oh.ws.${getActiveWorkspaceId()}.pauseMarkers`;
    if (changes[activeKey]) {
      debouncedUpdateBadge();
    }
  });
}
