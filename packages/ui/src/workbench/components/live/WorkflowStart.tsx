/**
 * WorkflowStart — what the graph offers while a workflow holds no step
 * (the workflow runs plan, Decisions log, S88): the ways to begin, in the
 * rows of the editor's landing (`ActionRow`), in the middle of the graph.
 *
 *   - Add step: the step picker, hung on the row.
 *   - From a collection: the workspace's collections and their folders
 *     that hold a request a step can be made from (`workflow-seed.ts`),
 *     then the "Create Workflow from …" dialog; the requests ticked there
 *     become steps of this workflow.
 *   - Example: steps over the sample collection that pass a value from
 *     one to the next (`use-workflow-example.ts`) — on the sample the
 *     workspace holds, or on one the press adds first, which its row says.
 *
 * It stands over the graph and outside its canvas: it neither pans nor
 * zooms, and the graph under it keeps its own gestures.
 */

import {
  FolderOpenOutlined,
  FolderOutlined,
  LoadingOutlined,
  PlusOutlined,
  SisternodeOutlined,
} from '@ant-design/icons';
import type { DraftStep } from '@openheaders/core/live';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { usePopoverViewportFit } from '@openheaders/ui/shared/popover';
import { Dropdown } from 'antd';
import type React from 'react';
import { useMemo, useState } from 'react';
import { useSettingValue } from '../../settings/hooks';
import type { WorkflowSeedStep } from '../../types';
import CappedMenuPopup from '../shared/CappedMenuPopup';
import ActionRow from '../shell/ActionRow';
import CreateWorkflowFromRequestsModal, { type WorkflowFromRequestsTarget } from './CreateWorkflowFromRequestsModal';
import { StepPickerPopover } from './StepPicker';
import type { StepPick, StepPickerChoices } from './step-picker';
import { useWorkflowExample } from './use-workflow-example';
import { seedContainersOf } from './workflow-seed';

/** What a folder's row is set in by, a level. */
const CONTAINER_INDENT = 16;

interface Props {
  /** What the step picker lists. */
  choices: StepPickerChoices;
  /** The step picker is open at this start's row. */
  pickerOpen: boolean;
  onPickerOpenChange: (open: boolean) => void;
  /** A row of the step picker was taken. */
  onPick: (pick: StepPick) => void;
  /** Requests were ticked in a collection or a folder: a step is staged for each. */
  onSeed: (seeds: WorkflowSeedStep[]) => void;
  /** Whether the person may add the sample collection — the example adds it where the workspace holds none. */
  mayAddSample: boolean;
  /** The example was taken: these are its steps. */
  onExample: (steps: DraftStep[]) => void;
}

const WorkflowStart: React.FC<Props> = ({
  choices,
  pickerOpen,
  onPickerOpenChange,
  onPick,
  onSeed,
  mayAddSample,
  onExample,
}) => {
  const t = useT();
  const showHints = useSettingValue('general.showEmptyStateHints');
  const example = useWorkflowExample({ mayAddSample, sessionAuthoring: choices.sessionAuthoring });
  // The example's press may write the sample first: the row is held until its steps are in.
  const [buildingExample, setBuildingExample] = useState(false);
  const takeExample = async () => {
    if (example === null || buildingExample) return;
    setBuildingExample(true);
    try {
      const steps = await example.build();
      if (steps !== null) onExample(steps);
    } finally {
      setBuildingExample(false);
    }
  };
  const { collectionTrees } = useRequests();
  const containers = useMemo(
    () => seedContainersOf(collectionTrees, { sessionAuthoring: choices.sessionAuthoring }),
    [collectionTrees, choices.sessionAuthoring],
  );
  const containerMenuFit = usePopoverViewportFit<HTMLButtonElement>();
  const [target, setTarget] = useState<WorkflowFromRequestsTarget | null>(null);
  const hasRequests = choices.requests.length > 0 || (choices.sessionAuthoring && choices.sessionRequests.length > 0);

  const fromCollection = (
    <ActionRow
      ref={containerMenuFit.triggerRef}
      icon={<FolderOpenOutlined />}
      label={t('workbench.editors.live.start.fromCollection')}
      description={t(
        containers.length > 0
          ? 'workbench.editors.live.start.fromCollectionDesc'
          : 'workbench.editors.live.start.fromCollectionNone',
      )}
      showDescription={showHints || containers.length === 0}
      hasMenu={containers.length > 0}
      disabled={containers.length === 0}
      data-testid="wf-start-from-collection"
    />
  );

  return (
    <div className="oh-wf-start" data-testid="wf-start">
      <div className="oh-wf-start-lead">{t('workbench.editors.live.start.lead')}</div>
      <div className="oh-empty-actions">
        <StepPickerPopover
          open={pickerOpen}
          onOpenChange={onPickerOpenChange}
          placement="bottomLeft"
          choices={choices}
          onPick={onPick}
        >
          <ActionRow
            icon={<PlusOutlined />}
            label={t('workbench.editors.live.graph.menuAddStep')}
            description={t(
              hasRequests
                ? 'workbench.editors.live.start.addStepDesc'
                : 'workbench.editors.live.start.addStepDescNoRequests',
            )}
            showDescription={showHints}
            data-testid="wf-start-add-step"
          />
        </StepPickerPopover>
        {containers.length === 0 ? (
          fromCollection
        ) : (
          <Dropdown
            menu={{
              items: containers.map((container) => ({
                key: container.uid,
                icon: container.depth === 0 ? <FolderOpenOutlined /> : <FolderOutlined />,
                label: <span data-testid={`wf-start-container-${container.uid}`}>{container.name}</span>,
                style: { paddingInlineStart: 12 + container.depth * CONTAINER_INDENT },
                onClick: () => setTarget({ name: container.name, tree: container.tree }),
              })),
            }}
            popupRender={(menu) => <CappedMenuPopup menu={menu} maxHeight={containerMenuFit.maxHeight} />}
            trigger={['click']}
            autoAdjustOverflow={false}
            onOpenChange={containerMenuFit.onOpenChange}
          >
            {fromCollection}
          </Dropdown>
        )}
        {example !== null && (
          <ActionRow
            icon={buildingExample ? <LoadingOutlined /> : <SisternodeOutlined />}
            label={t('workbench.editors.live.start.example', { name: example.name })}
            description={
              example.collectionName === null
                ? t('workbench.editors.live.start.exampleDescAdds')
                : t('workbench.editors.live.start.exampleDesc', { collection: example.collectionName })
            }
            // What the press adds to the workspace is said before it, hints or no hints.
            showDescription={showHints || example.collectionName === null}
            disabled={buildingExample}
            onClick={() => void takeExample()}
            data-testid="wf-start-example"
          />
        )}
      </div>
      <CreateWorkflowFromRequestsModal
        target={target}
        confirm="add"
        onCancel={() => setTarget(null)}
        onCreate={(_name, seeds) => {
          setTarget(null);
          onSeed(seeds);
        }}
      />
    </div>
  );
};

export default WorkflowStart;
