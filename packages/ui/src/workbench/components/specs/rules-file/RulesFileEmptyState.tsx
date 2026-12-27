/**
 * The rules' tab where the workspace has no rules file — what the rules
 * are, in a title and a sentence, and for a person who may save one the
 * ways to begin: three rows, each starting its own text
 * (`rules-file-starter`), with that text read beside them
 * (`RulesFileStartPreview`). The text shown is the row's the pointer or
 * the keyboard is on, and the first row's while it is on none.
 *
 * Where the tab has no room for the rows and the text side by side, the
 * rows stand alone.
 */

import { ControlOutlined, EditOutlined } from '@ant-design/icons';
import type { MessageKey } from '@openheaders/i18n';
import { theme } from 'antd';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import ActionRow from '../../shell/ActionRow';
import RulesFileStartPreview, { START_PREVIEW_WIDTH_PX } from './RulesFileStartPreview';
import { RulesFileIcon } from './rules-file-icon';
import { RULES_FILE_STARTS, type RulesFileStart, rulesFileStarter, rulesFileStarterLines } from './rules-file-starter';

interface RulesFileEmptyStateProps {
  /** Whether the person is offered the start of a rules file. */
  mayStart: boolean;
  /** A row was pressed: its text goes to the editor. */
  onStart: (text: string) => void;
}

const ROWS: Record<RulesFileStart, { icon: React.ReactNode; label: MessageKey; description: MessageKey }> = {
  'built-in': {
    icon: <RulesFileIcon />,
    label: 'workbench.editors.spec.rulesFile.start.builtIn.label',
    description: 'workbench.editors.spec.rulesFile.start.builtIn.description',
  },
  regrade: {
    icon: <ControlOutlined />,
    label: 'workbench.editors.spec.rulesFile.start.regrade.label',
    description: 'workbench.editors.spec.rulesFile.start.regrade.description',
  },
  'own-rule': {
    icon: <EditOutlined />,
    label: 'workbench.editors.spec.rulesFile.start.ownRule.label',
    description: 'workbench.editors.spec.rulesFile.start.ownRule.description',
  },
};

const WORDS_WIDTH_PX = 320;
const GAP_PX = 32;
const PADDING_PX = 24;
/** The narrowest tab that holds the rows and the text side by side. */
const SIDE_BY_SIDE_PX = WORDS_WIDTH_PX + GAP_PX + START_PREVIEW_WIDTH_PX + 2 * PADDING_PX;

/** Whether an element is wide enough for the rows and the text side by side; true until it is measured. */
function useRoomForBoth(): [React.RefObject<HTMLDivElement | null>, boolean] {
  const holder = useRef<HTMLDivElement>(null);
  const [roomy, setRoomy] = useState(true);
  useEffect(() => {
    const element = holder.current;
    if (element === null) return;
    const read = () => setRoomy(element.getBoundingClientRect().width >= SIDE_BY_SIDE_PX);
    read();
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [holder, roomy];
}

const RulesFileEmptyState: React.FC<RulesFileEmptyStateProps> = ({ mayStart, onStart }) => {
  const t = useT();
  const { token } = theme.useToken();
  const [holder, roomy] = useRoomForBoth();
  const [pointed, setPointed] = useState<RulesFileStart | null>(null);
  const shown = pointed ?? RULES_FILE_STARTS[0];

  return (
    <div
      ref={holder}
      style={{ flex: 1, minHeight: 0, display: 'flex', overflow: 'auto' }}
      data-testid="rules-file-empty"
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: GAP_PX, padding: PADDING_PX, margin: 'auto' }}>
        <div style={{ flex: `0 0 ${WORDS_WIDTH_PX}px`, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div
            style={{ fontSize: 14, fontWeight: 500, color: token.colorText, padding: '0 12px' }}
            data-testid="rules-file-empty-title"
          >
            {t('workbench.editors.spec.rulesFile.none.title')}
          </div>
          <div style={{ fontSize: 12, lineHeight: 1.6, color: token.colorTextTertiary, padding: '0 12px' }}>
            {t('workbench.editors.spec.rulesFile.none.sentence')}
          </div>
          {mayStart && (
            // The rows are the controls; leaving their list puts the first row's text back.
            <div
              className="oh-empty-actions"
              style={{ width: '100%', marginTop: 6 }}
              onMouseLeave={() => setPointed(null)}
              onBlur={() => setPointed(null)}
            >
              {RULES_FILE_STARTS.map((start) => (
                <ActionRow
                  key={start}
                  icon={ROWS[start].icon}
                  label={t(ROWS[start].label)}
                  description={t(ROWS[start].description)}
                  showDescription
                  onMouseEnter={() => setPointed(start)}
                  onFocus={() => setPointed(start)}
                  onClick={() => onStart(rulesFileStarter(start))}
                  data-testid={`rules-file-start-${start}`}
                />
              ))}
            </div>
          )}
        </div>
        {mayStart && roomy && <RulesFileStartPreview of={t(ROWS[shown].label)} lines={rulesFileStarterLines(shown)} />}
      </div>
    </div>
  );
};

export default RulesFileEmptyState;
