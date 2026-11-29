/**
 * The two tags a step wears beside its name (the workflows redesign,
 * Step node): the protocol its request speaks, and its kind. A node's
 * are a size under the panel's.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { type RequestKind, requestKindMeta } from '../../request-kind-menu';
import { REQUEST_KIND_COLORS } from '../sidebar/icons';

export type StepTagSize = 'node' | 'panel';

const TAG_SIZE: Record<StepTagSize, React.CSSProperties> = {
  node: { padding: '0 5px', fontSize: 10, lineHeight: '14px' },
  panel: { padding: '0 5px', fontSize: 11, lineHeight: '16px' },
};

export function stepTagStyle(size: StepTagSize): React.CSSProperties {
  return { flex: 'none', borderRadius: 4, fontWeight: 600, whiteSpace: 'nowrap', ...TAG_SIZE[size] };
}

/** The colours of the kind tag, and of anything that stands where it does. */
export const KIND_TAG_COLORS: React.CSSProperties = {
  background: 'var(--oh-wf-tag-bg)',
  color: 'var(--oh-wf-tag-text)',
};

/** A protocol's tag wears the app's own colour for that kind of request, as the step's node does. */
function protocolTagColors(kind: RequestKind): React.CSSProperties {
  return {
    color: REQUEST_KIND_COLORS[kind],
    background: `color-mix(in srgb, ${REQUEST_KIND_COLORS[kind]} 14%, transparent)`,
  };
}

/** A protocol's tag. `children` are its words where they are not the protocol's own name — a request's method. */
export const ProtocolTag: React.FC<{ kind: RequestKind; size: StepTagSize; children?: React.ReactNode }> = ({
  kind,
  size,
  children,
}) => {
  const t = useT();
  return (
    <span style={{ ...stepTagStyle(size), ...protocolTagColors(kind) }}>
      {children ?? t(requestKindMeta(kind).labelKey)}
    </span>
  );
};

export const KindTag: React.FC<{ size: StepTagSize; children: React.ReactNode }> = ({ size, children }) => (
  <span style={{ ...stepTagStyle(size), ...KIND_TAG_COLORS }}>{children}</span>
);
