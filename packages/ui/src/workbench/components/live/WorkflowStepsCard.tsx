/**
 * WorkflowStepsCard — every step of a workflow in run order (the
 * workflows redesign, Workflow panel): its tags, and its last result or,
 * while no run has reached any step, what it does. A step no run has
 * reached shows its place in the list; steps that stand beside each other
 * in the graph are set in. A row opens its step;
 * the grip at a row's start drags the step to its place among the steps,
 * and the card's head opens the step picker to add one more.
 */

import { HolderOutlined } from '@ant-design/icons';
import type { DragEndEvent, Modifier } from '@dnd-kit/core';
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button } from 'antd';
import type React from 'react';
import { useState } from 'react';
import StepOverviewRow, { type OverviewStepFacts } from './StepOverviewRow';
import { StepPickerPopover } from './StepPicker';
import { countSummary } from './section-summary';
import type { StepPick, StepPickerChoices } from './step-picker';
import WorkflowCard from './WorkflowCard';
import { workflowSectionInfo } from './workflow-section-info';

interface Props {
  steps: readonly OverviewStepFacts[];
  /** The workflow is read-only here: a row still opens its step, and nothing moves or is added. */
  readOnly: boolean;
  onOpen: (stepUid: string) => void;
  /** The step at `from` was dropped at the place `to`. */
  onMove: (from: number, to: number) => void;
  /** What the step picker lists. */
  stepChoices: StepPickerChoices;
  /** A row of the step picker was taken. */
  onAdd: (pick: StepPick) => void;
}

// A row moves up and down its list alone.
const restrictVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

interface SortableStepRowProps {
  step: OverviewStepFacts;
  /** The step's place among the steps, from 1. */
  place: number;
  showResult: boolean;
  readOnly: boolean;
  onOpen: (stepUid: string) => void;
}

const SortableStepRow: React.FC<SortableStepRowProps> = ({ step, place, showResult, readOnly, onOpen }) => {
  const t = useT();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: step.uid,
    disabled: readOnly,
  });

  return (
    <StepOverviewRow
      step={step}
      showResult={showResult}
      idleWord={t('workbench.editors.live.lastRun.stateIdle')}
      onOpen={onOpen}
      testId={`wf-run-row-${step.id}`}
      lineTestId={`wf-run-facts-${step.id}`}
      place={place}
      setIn={step.beside}
      rowRef={setNodeRef}
      rowStyle={{ transform: CSS.Translate.toString(transform), transition }}
      dragging={isDragging}
      lead={
        readOnly ? (
          <span className="oh-wf-steps-grip" />
        ) : (
          <button
            type="button"
            ref={setActivatorNodeRef}
            className="oh-wf-steps-grip"
            data-testid={`wf-step-grip-${step.id}`}
            {...attributes}
            {...listeners}
            aria-label={t('workbench.editors.live.panel.dragToReorder')}
          >
            <HolderOutlined />
          </button>
        )
      }
    />
  );
};

const WorkflowStepsCard: React.FC<Props> = ({ steps, readOnly, onOpen, onMove, stepChoices, onAdd }) => {
  const t = useT();
  const [pickerOpen, setPickerOpen] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  // One column says how the last run left each step once a run has reached any of them.
  const showResult = steps.some((step) => step.mark.kind !== 'idle');

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (over === null || active.id === over.id) return;
    const from = steps.findIndex((step) => step.uid === active.id);
    const to = steps.findIndex((step) => step.uid === over.id);
    if (from !== -1 && to !== -1) onMove(from, to);
  };

  return (
    <WorkflowCard
      testId="wf-steps"
      title={t('workbench.editors.live.overview.stepsTitle')}
      info={workflowSectionInfo(t, 'steps')}
      fold={{ id: 'steps', summary: countSummary(t, 'steps', steps.length) }}
      extra={
        !readOnly && (
          <StepPickerPopover
            open={pickerOpen}
            onOpenChange={setPickerOpen}
            placement="bottomRight"
            choices={stepChoices}
            onPick={(pick) => {
              setPickerOpen(false);
              onAdd(pick);
            }}
          >
            <Button type="link" data-testid="wf-steps-add">
              {t('workbench.editors.live.graph.menuAddStep')}
            </Button>
          </StepPickerPopover>
        )
      }
    >
      {steps.length === 0 ? (
        <div className="oh-wf-card-note" data-testid="wf-steps-none">
          {t('workbench.editors.live.overview.stepsNone')}
        </div>
      ) : (
        <div className="oh-wf-card-columns oh-wf-steps-grid oh-wf-steps-head">
          <span>{t('workbench.editors.live.overview.colStep')}</span>
          <span>{t('workbench.editors.live.overview.colType')}</span>
          <span>
            {showResult ? t('workbench.editors.live.panel.lastRun') : t('workbench.editors.live.overview.colDoes')}
          </span>
        </div>
      )}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictVertical]}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={steps.map((step) => step.uid)} strategy={verticalListSortingStrategy}>
          {steps.map((step, index) => (
            <SortableStepRow
              key={step.uid}
              step={step}
              place={index + 1}
              showResult={showResult}
              readOnly={readOnly}
              onOpen={onOpen}
            />
          ))}
        </SortableContext>
      </DndContext>
    </WorkflowCard>
  );
};

export default WorkflowStepsCard;
