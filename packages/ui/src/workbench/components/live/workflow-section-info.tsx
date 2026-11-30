/**
 * What each section of the workflow view's panel is, behind the `(i)`
 * after its title (the workflow runs plan, Decisions log, S39) — the
 * request editor's `SettingsRowInfo` idiom brought to the panel: the
 * tab's word, the section's title, one example workflow with the
 * section's slice lit, then the section's sentence.
 *
 * Every popover of the panel leads with the same workflow — a call that
 * reboots a device, a listen on its broker, a send, a wait for the device
 * to come back, and the run of the four — so reading across the sections
 * builds one picture of a workflow seen section by section. The card's
 * tokens ride raw; only its caption is localized.
 */

import type { MessageKey } from '@openheaders/i18n';
import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import {
  EXAMPLE_CARD_POPOVER_WIDTH,
  ExampleCard,
  type ExampleCardLine,
  type InfoPopoverContent,
} from '@openheaders/ui/shared/info-popover';
import { STEP_TAB_WORD, type StepTab } from './step-tabs';

/** One key per section of a step's panel or of the workflow's, and one for a state's word with an `(i)` of its own. */
export type WorkflowSection =
  | 'stepLastRun'
  | 'heldByTurn'
  | 'request'
  | 'successCriteria'
  | 'poll'
  | 'retry'
  | 'timeout'
  | 'connection'
  | 'sendMessage'
  | 'expectMessage'
  | 'matchCriteria'
  | 'captures'
  | 'uses'
  | 'dependsOn'
  | 'requiredBy'
  | 'runCondition'
  | 'priority'
  | 'response'
  | 'sent'
  | 'messages'
  | 'lastRun'
  | 'attention'
  | 'steps'
  | 'workflowCaptures'
  | 'environments'
  | 'settings'
  | 'runs';

/** The one workflow every popover illustrates. */
const EX = {
  call: 'CALL',
  name: 'reboot',
  request: 'POST Reboot dev-1',
  criteria: 'passes: 202',
  poll: 'poll: 5 × 2 s',
  retry: 'retry: 3 ×',
  timeout: 'timeout: 30 s',
  after: 'after: login',
  gate: 'if: login 2xx',
  priority: 'priority: login.rank',
  captures: 'captures: commandId',
  reads: 'reads: {{step.login.token}}',
  listen: 'LISTEN',
  session: 'broker',
  connection: 'MQTT Devices broker',
  ready: 'ready within 5 s',
  send: 'SEND',
  sendName: 'ping',
  sendOn: 'on: broker',
  message: 'message: Ping dev-1',
  wait: 'WAIT',
  waitName: 'online',
  trigger: 'after: reboot',
  address: 'devices/dev-1/status',
  match: 'matches: commandId',
  within: 'within 30 s',
  run: 'RUN',
  manual: 'manual',
  env: 'env: staging',
  verdict: 'Passed 4 of 4',
  duration: '1.8 s',
  result: 'reboot: 202 in 132 ms',
  response: 'response: 86 B json',
  attention: 'attention: none',
} as const;

type TokenId = keyof typeof EX;

const tok = (id: TokenId) => ({ id, text: EX[id] });

const LINES: ExampleCardLine<TokenId>[] = [
  { opener: tok('call'), tokens: [tok('name'), tok('request')] },
  { tokens: [tok('criteria'), tok('poll'), tok('retry'), tok('timeout')] },
  { tokens: [tok('after'), tok('gate'), tok('priority')] },
  { tokens: [tok('captures'), tok('reads')] },
  { opener: tok('listen'), tokens: [tok('session'), tok('connection'), tok('ready')] },
  { opener: tok('send'), tokens: [tok('sendName'), tok('sendOn'), tok('message')] },
  { opener: tok('wait'), tokens: [tok('waitName'), tok('trigger'), tok('address')] },
  { tokens: [tok('match'), tok('within')] },
  { opener: tok('run'), tokens: [tok('manual'), tok('env'), tok('verdict'), tok('duration')] },
  { tokens: [tok('result'), tok('response'), tok('attention')] },
];

/** The slice of the example each section lights. */
const LIT: Record<WorkflowSection, readonly TokenId[]> = {
  stepLastRun: ['result'],
  heldByTurn: ['call', 'name', 'request'],
  request: ['request'],
  successCriteria: ['criteria'],
  poll: ['poll'],
  retry: ['retry'],
  timeout: ['timeout'],
  connection: ['connection', 'ready'],
  sendMessage: ['sendOn', 'message'],
  expectMessage: ['trigger', 'address', 'within'],
  matchCriteria: ['match'],
  captures: ['captures'],
  uses: ['reads'],
  dependsOn: ['after'],
  requiredBy: ['name', 'trigger'],
  runCondition: ['gate'],
  priority: ['priority'],
  response: ['response'],
  sent: ['message'],
  messages: ['address', 'match'],
  lastRun: ['verdict', 'duration'],
  attention: ['attention'],
  steps: ['call', 'listen', 'send', 'wait'],
  workflowCaptures: ['captures', 'reads'],
  environments: ['env'],
  settings: ['run'],
  runs: ['run'],
};

const TITLE_KEY: Record<WorkflowSection, MessageKey> = {
  stepLastRun: 'workbench.editors.live.panel.lastRun',
  heldByTurn: 'workbench.editors.live.run.row.heldByTurn',
  request: 'workbench.editors.live.request.title',
  successCriteria: 'workbench.editors.live.sections.successCriteria',
  poll: 'workbench.editors.live.sections.poll',
  retry: 'workbench.editors.live.sections.retryPolicy',
  timeout: 'workbench.editors.live.sections.timeout',
  connection: 'workbench.editors.live.connection.title',
  sendMessage: 'workbench.editors.live.send.title',
  expectMessage: 'workbench.editors.live.expect.title',
  matchCriteria: 'workbench.editors.live.criteria.matchTitle',
  captures: 'workbench.editors.live.captures.title',
  uses: 'workbench.editors.live.uses.title',
  dependsOn: 'workbench.editors.live.sections.dependsOn',
  requiredBy: 'workbench.editors.live.requiredBy.title',
  runCondition: 'workbench.editors.live.sections.runCondition',
  priority: 'workbench.editors.live.sections.priority',
  response: 'workbench.editors.live.panel.response',
  sent: 'workbench.editors.live.panel.message',
  messages: 'workbench.editors.live.panel.message',
  lastRun: 'workbench.editors.live.panel.lastRun',
  attention: 'workbench.editors.live.overview.attentionTitle',
  steps: 'workbench.editors.live.overview.stepsTitle',
  workflowCaptures: 'workbench.editors.live.captures.title',
  environments: 'workbench.editors.live.overview.environmentsTitle',
  settings: 'workbench.editors.live.overview.settingsTitle',
  runs: 'workbench.editors.live.history.title',
};

const SUMMARY_KEY: Record<WorkflowSection, MessageKey> = {
  stepLastRun: 'workbench.editors.live.panel.lastRunInfo',
  heldByTurn: 'workbench.editors.live.run.row.heldByTurnInfo',
  request: 'workbench.editors.live.request.description',
  successCriteria: 'workbench.editors.live.criteria.successDescription',
  poll: 'workbench.editors.live.sections.pollInfo',
  retry: 'workbench.editors.live.sections.retryDescription',
  timeout: 'workbench.editors.live.sections.timeoutDescription',
  connection: 'workbench.editors.live.connection.description',
  sendMessage: 'workbench.editors.live.send.description',
  expectMessage: 'workbench.editors.live.expect.description',
  matchCriteria: 'workbench.editors.live.criteria.matchDescription',
  captures: 'workbench.editors.live.captures.description',
  uses: 'workbench.editors.live.uses.description',
  dependsOn: 'workbench.editors.live.deps.description',
  requiredBy: 'workbench.editors.live.requiredBy.description',
  runCondition: 'workbench.editors.live.gate.description',
  priority: 'workbench.editors.live.priority.description',
  response: 'workbench.editors.live.panel.responseDescription',
  sent: 'workbench.editors.live.panel.sentDescription',
  messages: 'workbench.editors.live.panel.messagesDescription',
  lastRun: 'workbench.editors.live.overview.lastRunInfo',
  attention: 'workbench.editors.live.overview.attentionDescription',
  steps: 'workbench.editors.live.overview.stepsDescription',
  workflowCaptures: 'workbench.editors.live.overview.capturesDescription',
  environments: 'workbench.editors.live.overview.environmentsDescription',
  settings: 'workbench.editors.live.overview.settingsDescription',
  runs: 'workbench.editors.live.history.description',
};

/** A section's longer note, under its sentence. */
const DESCRIPTION_KEY: Partial<Record<WorkflowSection, MessageKey>> = {
  retry: 'workbench.editors.live.sections.retryInfo',
};

/** The tab of a step's panel a section is on — the workflow's own sections are on its Overview or its History. */
const STEP_TAB_OF: Partial<Record<WorkflowSection, StepTab>> = {
  stepLastRun: 'last-run',
  heldByTurn: 'last-run',
  request: 'setup',
  successCriteria: 'setup',
  poll: 'settings',
  retry: 'settings',
  timeout: 'settings',
  connection: 'setup',
  sendMessage: 'setup',
  expectMessage: 'setup',
  matchCriteria: 'setup',
  captures: 'setup',
  uses: 'setup',
  dependsOn: 'flow',
  requiredBy: 'flow',
  runCondition: 'flow',
  priority: 'flow',
  response: 'last-run',
  sent: 'last-run',
  messages: 'last-run',
};

function kickerKeyOf(section: WorkflowSection): MessageKey {
  const stepTab = STEP_TAB_OF[section];
  if (stepTab !== undefined) return STEP_TAB_WORD[stepTab];
  return section === 'runs' ? 'workbench.editors.live.panel.tabHistory' : 'workbench.editors.live.panel.tabOverview';
}

function WorkflowExampleCard({ lit }: { lit: ReadonlySet<TokenId> }) {
  const t = useT();
  return <ExampleCard caption={t('workbench.editors.live.panel.exampleCaption')} lines={LINES} lit={lit} />;
}

/** Popover content for one section of the panel. */
export function workflowSectionInfo(t: Translate, section: WorkflowSection): InfoPopoverContent {
  const descriptionKey = DESCRIPTION_KEY[section];
  return {
    title: t(TITLE_KEY[section]),
    kicker: t(kickerKeyOf(section)),
    diagram: <WorkflowExampleCard lit={new Set(LIT[section])} />,
    maxWidth: EXAMPLE_CARD_POPOVER_WIDTH,
    summary: t(SUMMARY_KEY[section]),
    ...(descriptionKey !== undefined ? { description: t(descriptionKey) } : {}),
  };
}
