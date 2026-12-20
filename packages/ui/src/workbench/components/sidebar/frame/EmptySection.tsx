/**
 * EmptySection — what a section with no row shows: the block an empty
 * container shows (`../EmptyBlock`), in the section's own words — what it
 * holds none of, one sentence, and a button for each road to its first
 * content.
 *
 * A road is drawn only where it is handed. With none the title stands
 * alone: a sentence that invites a press says nothing to someone who has
 * no press.
 */

import { PlusOutlined } from '@ant-design/icons';
import type React from 'react';
import { EmptyBlock, EmptyBlockButton } from '../EmptyBlock';
import { ROW_HEIGHT } from '../tree-geometry';
import { emptyBlockPlaces } from '../trees/empty-block';

/** A road to an empty section's first content. */
export interface EmptySectionAction {
  label: string;
  onClick: () => void;
  testId?: string;
}

/** What an empty section says. */
export interface SectionEmpty {
  title: string;
  sentence: string;
  actions: readonly EmptySectionAction[];
}

/** A section's empty state from its words and the roads the person is offered: one not offered is left out. */
export function sectionEmpty(
  title: string,
  sentence: string,
  roads: readonly (EmptySectionAction | false | null | undefined)[],
): SectionEmpty {
  return { title, sentence, actions: roads.filter((road): road is EmptySectionAction => Boolean(road)) };
}

const PLUS = <PlusOutlined style={{ fontSize: 10 }} />;

export function EmptySection({ empty }: { empty: SectionEmpty }): React.ReactElement {
  const offered = empty.actions.length > 0;
  const places = emptyBlockPlaces({ buttons: offered, sentence: false });
  return (
    <EmptyBlock
      className="rules-sidebar-empty-state"
      title={empty.title}
      message={offered ? empty.sentence : undefined}
      style={{ height: places * ROW_HEIGHT }}
    >
      {offered &&
        empty.actions.map((action) => (
          <EmptyBlockButton
            key={action.label}
            icon={PLUS}
            label={action.label}
            onClick={action.onClick}
            data-testid={action.testId}
          />
        ))}
    </EmptyBlock>
  );
}
