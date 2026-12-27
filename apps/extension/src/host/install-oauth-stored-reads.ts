/**
 * Boot-time wiring: the workbench page reads an OAuth 2.0 token off its
 * workspace's stored slot. The page holds no sync engine — the
 * background's makes every write and keeps the slot — so a session that
 * dials in this page and a script that reads a credential here take the
 * bundle as it is stored.
 */

import { readOAuthBundlesOffStoredSlots } from '@openheaders/oracle/entity/oauth-token-store';

readOAuthBundlesOffStoredSlots();
