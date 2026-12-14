/**
 * SpecVisualGroupBy — how a section of a spec's page lists its
 * operations, at the section's head: under their paths, or under the
 * tags they name. The two stand whole beside the words that say what
 * they are (`SpecVisualChoice`), the one the page lists by marked; a
 * press on the other asks for it. Nothing of the text changes.
 */

import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { theme } from 'antd';
import type React from 'react';
import { useRef } from 'react';
import { SPEC_SMALL } from '../../panels/spec-preview/spec-card-sizes';
import { SPEC_GROUPINGS, type SpecGrouping } from '../spec-grouping';
import SpecVisualChoice from './SpecVisualChoice';

const WORDS: Record<SpecGrouping, MessageKey> = {
  paths: 'workbench.editors.spec.visual.groupBy.paths',
  tags: 'workbench.editors.spec.visual.groupBy.tags',
};

const STYLE: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  alignSelf: 'center',
  gap: 6,
  marginInlineStart: 'auto',
  whiteSpace: 'nowrap',
};

interface SpecVisualGroupByProps {
  grouping: SpecGrouping;
  onGrouping: (grouping: SpecGrouping) => void;
}

const SpecVisualGroupBy: React.FC<SpecVisualGroupByProps> = ({ grouping, onGrouping }) => {
  const { token } = theme.useToken();
  const t = useT();
  const setRef = useRef<HTMLDivElement>(null);
  return (
    <span style={STYLE} data-testid="spec-visual-group-by" data-grouping={grouping}>
      <span style={{ color: token.colorTextTertiary, fontSize: SPEC_SMALL }}>
        {t('workbench.editors.spec.visual.groupBy')}
      </span>
      <SpecVisualChoice
        text={grouping}
        values={SPEC_GROUPINGS}
        wording={(value) => t(WORDS[value])}
        onValue={onGrouping}
        setRef={setRef}
      />
    </span>
  );
};

export default SpecVisualGroupBy;
