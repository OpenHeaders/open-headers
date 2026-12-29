// @vitest-environment jsdom
/**
 * The spec tab's Lint button and the panel it opens. Pins:
 *   - the button says it opens a panel and whether that panel is open;
 *     nothing of the panel is drawn before the first press;
 *   - the panel is named, offers its three views on one switch and shows
 *     one at a time; its close mark closes it;
 *   - the panel takes focus once it has opened, and the button takes it
 *     back when the panel closes with focus inside it, and only then;
 *   - "In this editor" says the strip's own facts: the counts, a grade a
 *     count; the strip's sentence where the rules gave no answer here,
 *     with its press that asks again; that the rules did not check the
 *     text here with the command that does, and a press that shows it;
 *   - the foot says whose rules check the text under every view: the
 *     strip's sentence where the rules checked it, that a format has no
 *     rules, or that the workspace has no rules file once the page
 *     knows;
 *   - the way to the rules file is drawn only where a shell hands one,
 *     once, and a press on it closes the panel;
 *   - "Command" says where to run the line, prints it for the spec's own
 *     file and copies it as printed, the copy mark answering with a
 *     check; a path held back prints the command's word for a file with
 *     one sentence, and the copy never carries the path;
 *   - "Run in Terminal" is drawn only where the host has a terminal and
 *     the line names a file; its press hands the terminal what follows
 *     `oh`, the folder of the workspace shown and the command's name,
 *     and closes the panel; in a workspace with no folder on disk it is
 *     greyed, says why at a hover and runs nothing;
 *   - "CI" shows the first provider's file under its name around that
 *     line, offers every provider by name and shows the file of the one
 *     picked, copies the file as shown, carries a held path as the
 *     command's word with the same sentence, keeps focus inside the
 *     panel after a pick, and keeps the provider picked while another
 *     view is shown and while the panel is closed.
 */

// The panel's switch measures itself.
import '../../../helpers/resize-observer';

import type { SpecProblem } from '@openheaders/core/spec-problems';
import type { RunOhInTerminal } from '@openheaders/ui/workbench/components/panels/terminal/use-run-oh-in-terminal';
import SpecLintButton from '@openheaders/ui/workbench/components/specs/lint/SpecLintButton';
import type { SpecLintViewsProps } from '@openheaders/ui/workbench/components/specs/lint/SpecLintPanel';
import {
  SPEC_LINT_CI_PROVIDERS,
  specLintCiFileName,
  specLintCiSnippet,
} from '@openheaders/ui/workbench/components/specs/lint/spec-lint-ci';
import {
  NO_RULES_STANDING,
  type SpecRulesStanding,
} from '@openheaders/ui/workbench/components/specs/problems/spec-rules-standing';
import { OpenRulesFileProvider } from '@openheaders/ui/workbench/hooks/OpenRulesFileContext';
import { EMPTY_GIT_SNAPSHOT, type WorkspaceGitSnapshot } from '@openheaders/ui/workbench/stores/git-status-store';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import { afterEach, describe, expect, it, vi } from 'vitest';

/** What the host hands the panel: the terminal's door (none on a host with no terminal), and where the workspace's folder is. */
const host = vi.hoisted(() => ({
  runOhInTerminal: null as RunOhInTerminal | null,
  folders: new Map<string, string>(),
}));

vi.mock('@openheaders/ui/workbench/components/panels/terminal/use-run-oh-in-terminal', () => ({
  useRunOhInTerminal: () => host.runOhInTerminal,
}));

vi.mock('@openheaders/ui/workbench/stores/git-status-store', async (original) => ({
  ...(await original<typeof import('@openheaders/ui/workbench/stores/git-status-store')>()),
  useWorkspaceGitSnapshot: (workspaceId: string | null): WorkspaceGitSnapshot => {
    const rootDir = workspaceId === null ? undefined : host.folders.get(workspaceId);
    return rootDir === undefined ? EMPTY_GIT_SNAPSHOT : { ...EMPTY_GIT_SNAPSHOT, bound: true, rootDir };
  },
}));

afterEach(() => {
  cleanup();
  host.runOhInTerminal = null;
  host.folders.clear();
});

const problem = (severity: SpecProblem['severity']): SpecProblem => ({
  severity,
  source: 'text',
  message: 'A problem.',
  place: null,
});

const RAN: SpecRulesStanding = {
  kind: 'ran',
  format: 'openapi',
  problems: [],
  leftOut: 0,
  rulesFile: { kind: 'none' },
};
const RAN_FROM_THE_FILE: SpecRulesStanding = { ...RAN, rulesFile: { kind: 'read' } };

/** A spec of a format with rules, on a host that ran them and found nothing. */
const CHECKED_HERE: Omit<SpecLintViewsProps, 'onCheckAgain'> = {
  problems: [],
  standing: RAN,
  runHere: true,
  format: 'openapi-3.1',
  rulesFile: { known: false },
  specPath: 'specs/notes-api-x7k2abcd',
  rootFileName: 'index.yaml',
  workspaceId: 'ws-notes',
};

function lint(props: Partial<SpecLintViewsProps> = {}, openRulesFile?: () => void) {
  const onCheckAgain = vi.fn();
  const button = <SpecLintButton {...CHECKED_HERE} onCheckAgain={onCheckAgain} {...props} />;
  // A test page never ends a motion, and the panel takes focus once its own has ended.
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <input data-testid="elsewhere" />
      {openRulesFile ? <OpenRulesFileProvider openRulesFile={openRulesFile}>{button}</OpenRulesFileProvider> : button}
    </ConfigProvider>,
  );
  return { onCheckAgain };
}

const button = (): HTMLElement => screen.getByTestId('spec-lint');
const press = () => fireEvent.click(button());
const saysOpen = (): string | null => button().getAttribute('aria-expanded');
const text = (testId: string): string | null => screen.queryByTestId(testId)?.textContent ?? null;
const show = (view: 'In this editor' | 'Command' | 'CI') => fireEvent.click(screen.getByRole('radio', { name: view }));

describe('the Lint button', () => {
  it('draws nothing of its panel until pressed, and says what it opens and whether it is open', () => {
    lint();
    expect(button().textContent).toBe('Lint');
    expect(button().getAttribute('aria-haspopup')).toBe('dialog');
    expect(saysOpen()).toBe('false');
    expect(screen.queryByTestId('spec-lint-panel')).toBeNull();

    press();

    expect(saysOpen()).toBe('true');
    const panel = screen.getByTestId('spec-lint-panel');
    expect(panel.getAttribute('role')).toBe('dialog');
    expect(panel.getAttribute('aria-label')).toBe('Lint');

    press();
    expect(saysOpen()).toBe('false');
  });

  it('offers its three views on one switch, the first shown, one at a time', () => {
    lint();
    press();
    expect(['here', 'command', 'ci'].map((view) => text(`spec-lint-view-${view}`))).toEqual([
      'In this editor',
      'Command',
      'CI',
    ]);
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'In this editor' })).toHaveProperty('checked', true);
    expect(screen.queryByTestId('spec-lint-here')).not.toBeNull();
    expect(screen.queryByTestId('spec-lint-command')).toBeNull();
    expect(screen.queryByTestId('spec-lint-ci')).toBeNull();

    show('Command');

    expect(screen.queryByTestId('spec-lint-here')).toBeNull();
    expect(screen.queryByTestId('spec-lint-command')).not.toBeNull();
  });

  it('hands focus to the panel once it has opened, and takes it back when the panel closes with focus inside', async () => {
    lint();
    press();
    const panel = screen.getByTestId('spec-lint-panel');
    await waitFor(() => expect(document.activeElement).toBe(panel));

    press();

    expect(saysOpen()).toBe('false');
    expect(document.activeElement).toBe(button());
  });

  it('leaves focus where a person put it when the panel closes with focus outside', async () => {
    lint();
    press();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId('spec-lint-panel')));
    const elsewhere = screen.getByTestId('elsewhere');
    elsewhere.focus();

    press();

    expect(saysOpen()).toBe('false');
    expect(document.activeElement).toBe(elsewhere);
  });

  it('closes by the panel’s close mark, named for what it does, and the button holds focus again', () => {
    lint();
    press();
    const close = screen.getByTestId('spec-lint-close');
    expect(close.getAttribute('aria-label')).toBe('Close');
    close.focus();

    fireEvent.click(close);

    expect(saysOpen()).toBe('false');
    expect(document.activeElement).toBe(button());
  });
});

describe('the Lint panel — In this editor', () => {
  it('counts the text’s problems by grade, each grade a count of its own', () => {
    lint({ problems: [problem('error'), problem('warning'), problem('warning'), problem('hint')] });
    press();
    expect(text('spec-lint-count-errors')).toBe('1 error');
    expect(text('spec-lint-count-warnings')).toBe('2 warnings');
    expect(text('spec-lint-count-hints')).toBe('1 hint');
  });

  it('leaves a grade with no problem out', () => {
    lint({ problems: [problem('warning')] });
    press();
    expect(text('spec-lint-counts')).toBe('1 warning');
    expect(text('spec-lint-count-errors')).toBeNull();
    expect(text('spec-lint-count-hints')).toBeNull();
  });

  it('says the text has no problem once the rules answered, and that they are being checked until then', () => {
    lint({ standing: { kind: 'pending' } });
    press();
    expect(text('spec-lint-counts')).toBe('Checking the rules…');
    cleanup();

    lint();
    press();
    expect(text('spec-lint-counts')).toBe('No problems found');
  });

  it('says nothing of the counts or of the rules before the first read', () => {
    lint({ problems: null });
    press();
    expect(text('spec-lint-counts')).toBeNull();
    expect(text('spec-rules-line')).toBeNull();
  });

  it('says why the rules gave no answer in the strip’s sentence, with its press that asks again', () => {
    const { onCheckAgain } = lint({ standing: { kind: 'gave-up' } });
    press();
    expect(text('spec-lint-counts')).toBeNull();
    const here = screen.getByTestId('spec-lint-here');
    expect(here.contains(screen.getByTestId('spec-rules-sentence'))).toBe(true);
    expect(text('spec-rules-sentence')).toBe('The rules did not finish on this text');
    fireEvent.click(screen.getByTestId('spec-rules-again'));
    expect(onCheckAgain).toHaveBeenCalledTimes(1);
  });

  it('says the rules did not check the text here and names the command that does, on a host that runs none', () => {
    lint({ standing: NO_RULES_STANDING, runHere: false });
    press();
    expect(text('spec-lint-not-checked-here')).toBe(
      'The OpenAPI rules did not check this text here; the command oh spec lint does.',
    );
    expect(text('spec-lint-no-rules')).toBeNull();
    cleanup();

    lint({ standing: { kind: 'elsewhere', format: 'asyncapi' }, runHere: false, format: 'asyncapi' });
    press();
    expect(text('spec-rules-sentence')).toBe('The AsyncAPI rules run in Chrome and Edge');
    expect(text('spec-lint-not-checked-here')).toBe(
      'The AsyncAPI rules did not check this text here; the command oh spec lint does.',
    );
  });

  it('shows the command at the press beside that sentence', () => {
    lint({ standing: NO_RULES_STANDING, runHere: false });
    press();
    expect(text('spec-lint-show-command')).toBe('Show the command');

    fireEvent.click(screen.getByTestId('spec-lint-show-command'));

    expect(screen.getByRole('radio', { name: 'Command' })).toHaveProperty('checked', true);
    expect(text('spec-lint-command-line')).toBe('oh spec lint specs/notes-api-x7k2abcd/index.yaml');
  });

  it('does not say so where this host ran the rules', () => {
    lint();
    press();
    expect(text('spec-lint-not-checked-here')).toBeNull();
    expect(screen.queryByTestId('spec-lint-show-command')).toBeNull();
    expect(text('spec-lint-no-rules')).toBeNull();
  });
});

describe('the Lint panel — the foot', () => {
  const inFoot = (testId: string): boolean => {
    const part = screen.queryByTestId(testId);
    return part !== null && screen.getByTestId('spec-lint-foot').contains(part);
  };

  it('says whose rules checked the text, under every view', () => {
    lint();
    press();
    for (const view of ['In this editor', 'Command', 'CI'] as const) {
      show(view);
      expect(inFoot('spec-rules-sentence')).toBe(true);
      expect(text('spec-rules-sentence')).toBe('OpenAPI rules, built in');
    }
  });

  it('says a format has no rules, and nothing of a rules file for it', () => {
    lint(
      { standing: NO_RULES_STANDING, runHere: false, format: 'protobuf', rulesFile: { known: true, text: null } },
      vi.fn(),
    );
    press();
    expect(text('spec-lint-counts')).toBe('No problems found');
    expect(inFoot('spec-lint-no-rules')).toBe(true);
    expect(text('spec-lint-no-rules')).toBe(
      'This format has no rules: the text is only checked for whether it parses.',
    );
    expect(text('spec-lint-not-checked-here')).toBeNull();
    expect(text('spec-lint-no-rules-file')).toBeNull();
    expect(screen.queryByTestId('spec-lint-open-rules-file')).toBeNull();
  });

  it('says the workspace has no rules file once the page knows, where no rules checked the text here', () => {
    lint({ standing: NO_RULES_STANDING, runHere: false, rulesFile: { known: true, text: null } });
    press();
    expect(inFoot('spec-lint-no-rules-file')).toBe(true);
    expect(text('spec-lint-no-rules-file')).toBe('This workspace has no spec rules of its own.');
    cleanup();

    lint({ standing: NO_RULES_STANDING, runHere: false });
    press();
    expect(text('spec-lint-no-rules-file')).toBeNull();
  });

  it('says it once where the built-in rules checked the text: the strip’s sentence stands for it', () => {
    lint({ rulesFile: { known: true, text: null } });
    press();
    expect(text('spec-rules-sentence')).toBe('OpenAPI rules, built in');
    expect(text('spec-lint-no-rules-file')).toBeNull();
  });

  it('draws no foot where there is nothing to say and no way to hand', () => {
    lint({ standing: NO_RULES_STANDING, runHere: false });
    press();
    expect(screen.queryByTestId('spec-lint-foot')).toBeNull();
  });
});

describe('the Lint panel — the way to the rules file', () => {
  it('hands it in the foot under every view, and its press opens the rules file and closes the panel', () => {
    const openRulesFile = vi.fn();
    lint({ rulesFile: { known: true, text: null } }, openRulesFile);
    press();
    show('CI');
    expect(text('spec-lint-open-rules-file')).toBe('Open Spec Rules');

    fireEvent.click(screen.getByTestId('spec-lint-open-rules-file'));

    expect(openRulesFile).toHaveBeenCalledTimes(1);
    expect(saysOpen()).toBe('false');
  });

  it('hands it before the page knows of a rules file, and where no rules checked the text here', () => {
    lint({}, vi.fn());
    press();
    expect(text('spec-lint-open-rules-file')).toBe('Open Spec Rules');
    cleanup();

    lint({ standing: NO_RULES_STANDING, runHere: false }, vi.fn());
    press();
    expect(text('spec-lint-open-rules-file')).toBe('Open Spec Rules');
  });

  it('draws no press where no shell hands the way', () => {
    lint({ rulesFile: { known: true, text: null } });
    press();
    expect(text('spec-rules-sentence')).toBe('OpenAPI rules, built in');
    expect(screen.queryByTestId('spec-lint-open-rules-file')).toBeNull();
  });

  it('draws no second press where the strip’s sentence opens the rules file, and that press closes the panel too', () => {
    const openRulesFile = vi.fn();
    lint({ standing: RAN_FROM_THE_FILE, rulesFile: { known: true, text: 'extends: []\n' } }, openRulesFile);
    press();
    expect(screen.queryByTestId('spec-lint-open-rules-file')).toBeNull();
    const sentence = screen.getByTestId('spec-rules-sentence');
    expect(sentence.tagName).toBe('BUTTON');
    expect(sentence.textContent).toBe('OpenAPI rules, from this workspace’s spec rules');

    fireEvent.click(sentence);

    expect(openRulesFile).toHaveBeenCalledTimes(1);
    expect(saysOpen()).toBe('false');
  });
});

describe('the Lint panel — Command', () => {
  const writeText = vi.fn();
  const command = (props: Partial<SpecLintViewsProps> = {}) => {
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    lint(props);
    press();
    show('Command');
  };
  const copy = (): HTMLElement => screen.getByTestId('spec-lint-command-copy');

  it('says where to run the line and prints it for the spec’s own file, under no file’s name', () => {
    command();
    expect(text('spec-lint-command-how')).toBe('Run from the workspace folder’s root to check the saved file.');
    expect(text('spec-lint-command-line')).toBe('oh spec lint specs/notes-api-x7k2abcd/index.yaml');
    expect(text('spec-lint-command-held')).toBeNull();
    expect(screen.queryByTestId('spec-lint-command-line-name')).toBeNull();
  });

  it('prints the root file under the name it is saved with', () => {
    command({ rootFileName: 'openapi.v3.json' });
    expect(text('spec-lint-command-line')).toBe('oh spec lint specs/notes-api-x7k2abcd/openapi.v3.json');
  });

  it('copies the line as printed, and its copy mark, named for what it does, answers with a check', async () => {
    command();
    expect(copy().getAttribute('aria-label')).toBe('Copy');
    expect(copy().querySelector('.anticon-copy')).not.toBeNull();

    fireEvent.click(copy());

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith('oh spec lint specs/notes-api-x7k2abcd/index.yaml');
    await waitFor(() => expect(copy().querySelector('.anticon-check')).not.toBeNull());
    expect(copy().querySelector('.anticon-copy')).toBeNull();
  });

  it('a panel that goes while the check stands takes the check’s timer with it', async () => {
    const set = vi.spyOn(window, 'setTimeout');
    const cleared = vi.spyOn(window, 'clearTimeout');
    try {
      command();
      fireEvent.click(copy());
      await waitFor(() => expect(copy().querySelector('.anticon-check')).not.toBeNull());
      const beat = set.mock.results[set.mock.calls.findIndex(([, delay]) => delay === 1500)];
      expect(beat?.type).toBe('return');
      cleanup();
      expect(cleared).toHaveBeenCalledWith(beat?.value);
    } finally {
      set.mockRestore();
      cleared.mockRestore();
    }
  });

  it('prints the command’s word for a file where the path is held back, with one sentence, and copies no path', () => {
    command({ rootFileName: '$(touch PWNED).yaml' });
    expect(text('spec-lint-command-line')).toBe('oh spec lint <file>');
    expect(text('spec-lint-command-held')).toBe(
      'This spec’s path has characters a shell reads its own way: type it in place of <file>.',
    );

    fireEvent.click(copy());

    expect(writeText).toHaveBeenCalledWith('oh spec lint <file>');
  });
});

describe('the Lint panel — Run in Terminal', () => {
  const FOLDER = '/Users/dev/workspaces/notes';
  const command = (props: Partial<SpecLintViewsProps> = {}) => {
    lint(props);
    press();
    show('Command');
  };
  const run = (): HTMLElement => screen.getByTestId('spec-lint-command-run');

  it('draws no press on a host with no terminal, whatever folder the workspace has', () => {
    host.folders.set('ws-notes', FOLDER);
    command();
    expect(screen.queryByTestId('spec-lint-command-run')).toBeNull();
  });

  it('runs the line in the workspace’s folder under the command’s name, and leaves the panel', () => {
    const runOhInTerminal = vi.fn<RunOhInTerminal>();
    host.runOhInTerminal = runOhInTerminal;
    host.folders.set('ws-notes', FOLDER);
    command();
    expect(run().textContent).toBe('Run in Terminal');
    expect(run()).toHaveProperty('disabled', false);

    fireEvent.click(run());

    expect(runOhInTerminal).toHaveBeenCalledTimes(1);
    expect(runOhInTerminal).toHaveBeenCalledWith({
      args: 'spec lint specs/notes-api-x7k2abcd/index.yaml',
      cwd: FOLDER,
      title: 'oh spec lint',
      installBody:
        'This line is run by the oh command-line tool, which isn’t installed on this machine yet. Run this in any terminal to install it, then press Run in Terminal again:',
    });
    expect(saysOpen()).toBe('false');
  });

  it('runs in the folder of the workspace shown, not another’s', () => {
    const runOhInTerminal = vi.fn<RunOhInTerminal>();
    host.runOhInTerminal = runOhInTerminal;
    host.folders.set('ws-notes', FOLDER);
    host.folders.set('ws-other', '/Users/dev/workspaces/other');
    command({ workspaceId: 'ws-other' });

    fireEvent.click(run());

    expect(runOhInTerminal.mock.calls[0][0].cwd).toBe('/Users/dev/workspaces/other');
  });

  it('is greyed in a workspace with no folder on disk, says why at a hover, and runs nothing', async () => {
    const runOhInTerminal = vi.fn<RunOhInTerminal>();
    host.runOhInTerminal = runOhInTerminal;
    command();
    expect(run()).toHaveProperty('disabled', true);

    fireEvent.click(run());
    expect(runOhInTerminal).not.toHaveBeenCalled();
    expect(saysOpen()).toBe('true');

    // A greyed button hears a pointer, not a mouse.
    fireEvent.pointerEnter(run());
    expect(await screen.findByText('This workspace has no folder on disk.')).toBeTruthy();
  });

  it('says nothing at a hover where the workspace has a folder', async () => {
    host.runOhInTerminal = vi.fn<RunOhInTerminal>();
    host.folders.set('ws-notes', FOLDER);
    command();

    fireEvent.pointerEnter(run());

    // Longer than a tip takes to open.
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(screen.queryByText('This workspace has no folder on disk.')).toBeNull();
  });

  it('draws no press where the line names no file', () => {
    host.runOhInTerminal = vi.fn<RunOhInTerminal>();
    host.folders.set('ws-notes', FOLDER);
    command({ rootFileName: '$(touch PWNED).yaml' });
    expect(text('spec-lint-command-line')).toBe('oh spec lint <file>');
    expect(screen.queryByTestId('spec-lint-command-run')).toBeNull();
  });
});

describe('the Lint panel — CI', () => {
  const LINE = 'oh spec lint specs/notes-api-x7k2abcd/index.yaml';
  const [FIRST, SECOND] = SPEC_LINT_CI_PROVIDERS;
  const writeText = vi.fn();
  const ci = (props: Partial<SpecLintViewsProps> = {}) => {
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    lint(props);
    press();
    show('CI');
  };
  const pick = async (name: string) => {
    fireEvent.click(screen.getByTestId('spec-lint-ci-provider'));
    fireEvent.click(await screen.findByRole('menuitem', { name }));
  };
  const copy = (): HTMLElement => screen.getByTestId('spec-lint-ci-copy');

  it('shows the first provider’s file under its name, around the line for the spec’s own file', () => {
    ci();
    expect(text('spec-lint-ci-provider-label')).toBe(FIRST.name);
    expect(text('spec-lint-ci-file-name')).toBe(specLintCiFileName(FIRST.id));
    expect(text('spec-lint-ci-file')).toBe(specLintCiSnippet(FIRST.id, LINE));
    expect(text('spec-lint-ci-file')).toContain(LINE);
    expect(text('spec-lint-ci-held')).toBeNull();
  });

  it('offers every provider by its name, and shows the file of the one picked under its own name', async () => {
    ci();
    fireEvent.click(screen.getByTestId('spec-lint-ci-provider'));
    const offered = await screen.findAllByRole('menuitem');
    expect(offered.map((item) => item.textContent)).toEqual(SPEC_LINT_CI_PROVIDERS.map((provider) => provider.name));

    fireEvent.click(screen.getByRole('menuitem', { name: SECOND.name }));

    expect(text('spec-lint-ci-provider-label')).toBe(SECOND.name);
    expect(text('spec-lint-ci-file-name')).toBe(specLintCiFileName(SECOND.id));
    expect(text('spec-lint-ci-file')).toBe(specLintCiSnippet(SECOND.id, LINE));
    expect(text('spec-lint-ci-file')).not.toBe(specLintCiSnippet(FIRST.id, LINE));
  });

  it('prints the root file under the name it is saved with', () => {
    ci({ rootFileName: 'openapi.v3.json' });
    expect(text('spec-lint-ci-file')).toContain('oh spec lint specs/notes-api-x7k2abcd/openapi.v3.json');
  });

  it('copies the file as shown, without its name, and its copy mark answers with a check', async () => {
    ci();
    await pick(SECOND.name);

    fireEvent.click(copy());

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(specLintCiSnippet(SECOND.id, LINE));
    await waitFor(() => expect(copy().querySelector('.anticon-check')).not.toBeNull());
    expect(copy().querySelector('.anticon-copy')).toBeNull();
  });

  it('carries the command’s word for a file where the path is held back, with the sentence, and copies no path', () => {
    ci({ rootFileName: '$(touch PWNED).yaml' });
    expect(text('spec-lint-ci-file')).toBe(specLintCiSnippet(FIRST.id, 'oh spec lint <file>'));
    expect(text('spec-lint-ci-held')).toBe(
      'This spec’s path has characters a shell reads its own way: type it in place of <file>.',
    );

    fireEvent.click(copy());

    expect(writeText).toHaveBeenCalledWith(specLintCiSnippet(FIRST.id, 'oh spec lint <file>'));
  });

  it('keeps focus inside the panel after a pick, so the button takes it back at the close', async () => {
    ci();
    await pick(SECOND.name);
    expect(document.activeElement).toBe(screen.getByTestId('spec-lint-ci-provider'));

    press();

    expect(saysOpen()).toBe('false');
    expect(document.activeElement).toBe(button());
  });

  it('keeps the provider picked while another view is shown', async () => {
    ci();
    await pick(SECOND.name);

    show('Command');
    show('CI');

    expect(text('spec-lint-ci-provider-label')).toBe(SECOND.name);
    expect(text('spec-lint-ci-file')).toBe(specLintCiSnippet(SECOND.id, LINE));
  });

  it('keeps the view shown and the provider picked while the panel is closed', async () => {
    ci();
    await pick(SECOND.name);

    press();
    expect(saysOpen()).toBe('false');
    press();

    expect(text('spec-lint-ci-provider-label')).toBe(SECOND.name);
    expect(text('spec-lint-ci-file')).toBe(specLintCiSnippet(SECOND.id, LINE));
  });
});
