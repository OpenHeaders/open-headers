// @vitest-environment jsdom
/**
 * The spec tab's Lint button and the panel it opens. Pins:
 *   - the button says it opens a panel and whether that panel is open;
 *     nothing of the panel is drawn before the first press;
 *   - the panel takes focus once it has opened, and the button takes it
 *     back when the panel closes with focus inside it, and only then;
 *   - "In this editor" says the strip's own facts: the counts, the
 *     strip's sentence of the rules with its press that asks again, that
 *     the rules did not check the text here with the command that does,
 *     that a format has no rules, that the workspace has no rules file;
 *   - the way to the rules file is drawn only where a shell hands one,
 *     once, and a press on it closes the panel;
 *   - "Command" says where to run the line, prints it for the spec's own
 *     file and copies it as printed, the Copy answering with a check; a
 *     path held back prints the command's word for a file with one
 *     sentence, and Copy never carries the path;
 *   - "CI" shows the first provider's file around that line, offers
 *     every provider by name and shows the file of the one picked,
 *     copies the file as shown, carries a held path as the command's
 *     word with the same sentence, keeps focus inside the panel after a
 *     pick, and keeps the provider picked while the panel is closed.
 */

// The panel's tabs measure themselves.
import '../../../helpers/resize-observer';

import type { SpecProblem } from '@openheaders/core/spec-problems';
import SpecLintButton from '@openheaders/ui/workbench/components/specs/lint/SpecLintButton';
import type { SpecLintTabsProps } from '@openheaders/ui/workbench/components/specs/lint/SpecLintPanel';
import {
  SPEC_LINT_CI_PROVIDERS,
  specLintCiSnippet,
} from '@openheaders/ui/workbench/components/specs/lint/spec-lint-ci';
import {
  NO_RULES_STANDING,
  type SpecRulesStanding,
} from '@openheaders/ui/workbench/components/specs/problems/spec-rules-standing';
import { OpenRulesFileProvider } from '@openheaders/ui/workbench/hooks/OpenRulesFileContext';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(cleanup);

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
const CHECKED_HERE: Omit<SpecLintTabsProps, 'onCheckAgain'> = {
  problems: [],
  standing: RAN,
  runHere: true,
  format: 'openapi-3.1',
  rulesFile: { known: false },
  specPath: 'specs/notes-api-x7k2abcd',
  rootFileName: 'index.yaml',
};

function lint(props: Partial<SpecLintTabsProps> = {}, openRulesFile?: () => void) {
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
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['In this editor', 'Command', 'CI']);
    expect(screen.queryByTestId('spec-lint-command')).toBeNull();
    expect(screen.queryByTestId('spec-lint-ci')).toBeNull();

    press();
    expect(saysOpen()).toBe('false');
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
});

describe('the Lint panel — In this editor', () => {
  it('counts the text’s problems by grade on one line', () => {
    lint({ problems: [problem('error'), problem('warning'), problem('warning'), problem('hint')] });
    press();
    expect(text('spec-lint-counts')).toBe('1 error · 2 warnings · 1 hint');
  });

  it('leaves a grade with no problem out of the line', () => {
    lint({ problems: [problem('warning')] });
    press();
    expect(text('spec-lint-counts')).toBe('1 warning');
  });

  it('says the text has no problem once the rules answered, and that they are being checked until then', () => {
    lint({ standing: { kind: 'pending' } });
    press();
    expect(text('spec-lint-counts')).toBe('Checking the rules…');
    cleanup();

    lint();
    press();
    expect(text('spec-lint-counts')).toBe('No problems found');
    expect(text('spec-rules-sentence')).toBe('OpenAPI rules, built in');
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

  it('does not say so where this host ran the rules', () => {
    lint();
    press();
    expect(text('spec-lint-not-checked-here')).toBeNull();
    expect(text('spec-lint-no-rules')).toBeNull();
  });

  it('says a format has no rules, and nothing of a rules file for it', () => {
    lint(
      { standing: NO_RULES_STANDING, runHere: false, format: 'protobuf', rulesFile: { known: true, text: null } },
      vi.fn(),
    );
    press();
    expect(text('spec-lint-counts')).toBe('No problems found');
    expect(text('spec-lint-no-rules')).toBe(
      'This format has no rules: the text is only checked for whether it parses.',
    );
    expect(text('spec-lint-not-checked-here')).toBeNull();
    expect(text('spec-lint-no-rules-file')).toBeNull();
    expect(screen.queryByTestId('spec-lint-open-rules-file')).toBeNull();
  });
});

describe('the Lint panel — the way to the rules file', () => {
  it('says the workspace has none once the page knows, and its press opens the rules file and closes the panel', () => {
    const openRulesFile = vi.fn();
    lint({ rulesFile: { known: true, text: null } }, openRulesFile);
    press();
    expect(text('spec-lint-no-rules-file')).toBe('This workspace has no rules file.');
    expect(text('spec-lint-open-rules-file')).toBe('Open Rules File');

    fireEvent.click(screen.getByTestId('spec-lint-open-rules-file'));

    expect(openRulesFile).toHaveBeenCalledTimes(1);
    expect(saysOpen()).toBe('false');
  });

  it('does not say the workspace has none before the page knows', () => {
    lint({}, vi.fn());
    press();
    expect(text('spec-lint-no-rules-file')).toBeNull();
    expect(text('spec-lint-open-rules-file')).toBe('Open Rules File');
  });

  it('draws no press where no shell hands the way', () => {
    lint({ rulesFile: { known: true, text: null } });
    press();
    expect(text('spec-lint-no-rules-file')).toBe('This workspace has no rules file.');
    expect(screen.queryByTestId('spec-lint-open-rules-file')).toBeNull();
  });

  it('draws no second press where the strip’s sentence opens the rules file, and that press closes the panel too', () => {
    const openRulesFile = vi.fn();
    lint({ standing: RAN_FROM_THE_FILE, rulesFile: { known: true, text: 'extends: []\n' } }, openRulesFile);
    press();
    expect(screen.queryByTestId('spec-lint-open-rules-file')).toBeNull();
    const sentence = screen.getByTestId('spec-rules-sentence');
    expect(sentence.tagName).toBe('BUTTON');
    expect(sentence.textContent).toBe('OpenAPI rules, from the rules file');

    fireEvent.click(sentence);

    expect(openRulesFile).toHaveBeenCalledTimes(1);
    expect(saysOpen()).toBe('false');
  });
});

describe('the Lint panel — Command', () => {
  const writeText = vi.fn();
  const command = (props: Partial<SpecLintTabsProps> = {}) => {
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    lint(props);
    press();
    fireEvent.click(screen.getByRole('tab', { name: 'Command' }));
  };
  const copy = (): HTMLElement => screen.getByTestId('spec-lint-command-copy');

  it('says where to run the line and prints it for the spec’s own file', () => {
    command();
    expect(text('spec-lint-command-how')).toBe('Run from the workspace folder’s root to check the saved file.');
    expect(text('spec-lint-command-line')).toBe('oh spec lint specs/notes-api-x7k2abcd/index.yaml');
    expect(text('spec-lint-command-held')).toBeNull();
  });

  it('prints the root file under the name it is saved with', () => {
    command({ rootFileName: 'openapi.v3.json' });
    expect(text('spec-lint-command-line')).toBe('oh spec lint specs/notes-api-x7k2abcd/openapi.v3.json');
  });

  it('copies the line as printed, and its Copy answers with a check', async () => {
    command();
    expect(copy().textContent).toBe('Copy');
    expect(copy().querySelector('.anticon-copy')).not.toBeNull();

    fireEvent.click(copy());

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith('oh spec lint specs/notes-api-x7k2abcd/index.yaml');
    await waitFor(() => expect(copy().querySelector('.anticon-check')).not.toBeNull());
    expect(copy().querySelector('.anticon-copy')).toBeNull();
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

describe('the Lint panel — CI', () => {
  const LINE = 'oh spec lint specs/notes-api-x7k2abcd/index.yaml';
  const [FIRST, SECOND] = SPEC_LINT_CI_PROVIDERS;
  const writeText = vi.fn();
  const ci = (props: Partial<SpecLintTabsProps> = {}) => {
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    lint(props);
    press();
    fireEvent.click(screen.getByRole('tab', { name: 'CI' }));
  };
  const pick = async (name: string) => {
    fireEvent.click(screen.getByTestId('spec-lint-ci-provider'));
    fireEvent.click(await screen.findByRole('menuitem', { name }));
  };
  const copy = (): HTMLElement => screen.getByTestId('spec-lint-ci-copy');

  it('shows the first provider’s file around the line for the spec’s own file', () => {
    ci();
    expect(text('spec-lint-ci-provider-label')).toBe(FIRST.name);
    expect(text('spec-lint-ci-file')).toBe(specLintCiSnippet(FIRST.id, LINE));
    expect(text('spec-lint-ci-file')).toContain(LINE);
    expect(text('spec-lint-ci-held')).toBeNull();
  });

  it('offers every provider by its name, and shows the file of the one picked', async () => {
    ci();
    fireEvent.click(screen.getByTestId('spec-lint-ci-provider'));
    const offered = await screen.findAllByRole('menuitem');
    expect(offered.map((item) => item.textContent)).toEqual(SPEC_LINT_CI_PROVIDERS.map((provider) => provider.name));

    fireEvent.click(screen.getByRole('menuitem', { name: SECOND.name }));

    expect(text('spec-lint-ci-provider-label')).toBe(SECOND.name);
    expect(text('spec-lint-ci-file')).toBe(specLintCiSnippet(SECOND.id, LINE));
    expect(text('spec-lint-ci-file')).not.toBe(specLintCiSnippet(FIRST.id, LINE));
  });

  it('prints the root file under the name it is saved with', () => {
    ci({ rootFileName: 'openapi.v3.json' });
    expect(text('spec-lint-ci-file')).toContain('oh spec lint specs/notes-api-x7k2abcd/openapi.v3.json');
  });

  it('copies the file as shown, and its Copy answers with a check', async () => {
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

  it('keeps the provider picked while the panel is closed', async () => {
    ci();
    await pick(SECOND.name);

    press();
    expect(saysOpen()).toBe('false');
    press();

    expect(text('spec-lint-ci-provider-label')).toBe(SECOND.name);
    expect(text('spec-lint-ci-file')).toBe(specLintCiSnippet(SECOND.id, LINE));
  });
});
