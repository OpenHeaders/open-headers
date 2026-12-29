/**
 * API Requests › Files — the workspace's files, which a request's body
 * attaches and `{{file.X}}` reads.
 *
 * The page is one list. It reads and writes the files through the
 * page's files provider, which a plain handler cannot reach: its
 * buttons are its own, on its label line. The key keeps the name it
 * had on the Data page, which every link to the list goes by.
 */

import * as v from 'valibot';
import { registerSetting } from '../registry';

declare module '@openheaders/ui/workbench/settings/types' {
  interface SettingsMap {
    'data.filesBrowser': string;
  }
}

registerSetting({
  key: 'data.filesBrowser',
  type: 'files-browser',
  default: '',
  schema: v.string(),
  labelKey: 'workbench.settings.def.data.filesBrowser.label',
  descriptionKey: 'workbench.settings.def.data.filesBrowser.description',
  category: 'requestFiles',
  tags: [
    'file',
    'blob',
    'browser',
    'download',
    'preview',
    'attachment',
    'upload',
    'multipart',
    'export',
    'manifest',
    'audit',
    'clear',
    'delete',
  ],
  scope: 'user',
});
