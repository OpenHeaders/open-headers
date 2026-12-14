import { useSpec } from '@openheaders/ui/shared/hooks/readers/useSpec';
import type React from 'react';
import { useCallback, useSyncExternalStore } from 'react';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import { specFormatTag } from '../sidebar/icons';
import { specFormatMark } from './spec-format-labels';
import { getSpecLiveOutlines, subscribeSpecLiveOutlines } from './spec-live-outline';
import { specSaidVersion } from './spec-said-version';

/**
 * A spec's mark on its tab: its format's word and the version its text
 * declares, as its sidebar row leads with them, at the mark's own
 * width. `whileUnknown` is drawn until the shown workspace's specs hold
 * the spec.
 */
export const SpecTabMark: React.FC<{ specUid: string | undefined; whileUnknown: React.ReactNode }> = ({
  specUid,
  whileUnknown,
}) => {
  const spec = useSpec(useWorkbenchEditingScopeWorkspaceId(), specUid);
  const live = useSyncExternalStore(
    subscribeSpecLiveOutlines,
    useCallback(() => (specUid === undefined ? undefined : getSpecLiveOutlines().get(specUid)), [specUid]),
  );
  if (spec === null) return <>{whileUnknown}</>;
  const { word, version } = specFormatMark(spec.format, specSaidVersion(spec, live));
  return <>{specFormatTag(word, version, null, false)}</>;
};
