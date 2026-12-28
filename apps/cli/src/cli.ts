/**
 * `oh` — the Open Headers command line: headless scripting and CI
 * integration against the same daemon the extension and desktop app
 * use (the CLI plan). Every command is one `tools/call` POST to the
 * daemon's `/mcp` surface; admission, tiers, validation, and audit are
 * the server's — this binary is a protocol-only, engine-opaque client.
 * The daemon host's own control binary is `ohd` (the daemon
 * distribution); the two never share code beyond `@openheaders/core`
 * protocol constants.
 */

import { describeThrownError } from '@openheaders/core/telemetry';
import { maybeSpawnAutoUpgrade } from './auto-upgrade';
import { commandChangelog } from './changelog';
import type { CommandSpec } from './command-spec';
import {
  commandAutoUpdate,
  commandChannel,
  commandConnect,
  commandLogin,
  commandRequestAuthorize,
  commandStatus,
  runReadCommand,
  runToolCommand,
} from './commands';
import { completionScript } from './completions';
import { DAEMON_URL_ENV, DEFAULT_DAEMON_URL, TOKEN_ENV } from './connection';
import { EXEC_COMMANDS, findExecCommand } from './exec-commands';
import { EXIT_OPERATION_FAILED, EXIT_USAGE, exitCodeFor, OperationFailedError } from './exit-codes';
import { findMockCommand, MOCK_COMMANDS } from './mock-commands';
import { bootCliProductTelemetry, type CliProductTelemetry } from './product-telemetry';
import { findReadCommand, READ_COMMANDS } from './read-commands';
import { RULES_ROOM_WORD } from './rules-room-word';
import { RUN_COMMANDS, runRunCommand } from './run-commands';
import { runTui } from './tui/run';
import { bootUpdateNotify } from './update-check';
import { commandUpgrade } from './upgrade';
import { CLI_VERSION } from './version';
import { findWriteCommand, WRITE_COMMANDS } from './write-commands';

function usage(): string {
  const readLines = READ_COMMANDS.map((spec) => {
    const positional = spec.positional
      ? spec.positional.required
        ? ` <${spec.positional.name}>`
        : ` [${spec.positional.name}]`
      : '';
    const name = `${spec.group}${spec.verb ? ` ${spec.verb}` : ''}${positional}`;
    return `  ${name.padEnd(30)}${spec.summary}`;
  });
  const specLine = (spec: Pick<CommandSpec, 'group' | 'verb' | 'argsHelp' | 'summary'>) => {
    const name = `${spec.group} ${spec.verb} ${spec.argsHelp}`;
    return `  ${name.padEnd(30)}${spec.summary}`;
  };
  const writeLines = WRITE_COMMANDS.map(specLine);
  const execLines = EXEC_COMMANDS.map(specLine);
  const mockLines = MOCK_COMMANDS.map(specLine);
  const runLines = RUN_COMMANDS.map(specLine);
  return `oh v${CLI_VERSION} — Open Headers command line

Usage: oh <command> [options]

Commands:
  status                        Probe the daemon's /mcp surface (running / disabled / bad token)
  login [--label <name>]        Sign in on the daemon's own page and save the device credential it grants
  connect --token <secret>      Validate and save the daemon URL + token for later runs
  channel [stable|beta]         Show or set the release line version checks follow
  upgrade [--channel <line>]    Download and install the newest release of this binary
  autoupdate [on|off]           Show or set background self-update (binary installs only; default on)
  changelog                     Show this release's notes (embedded at build; works offline)
  spec lint <file>              Check an OpenAPI, AsyncAPI, Protobuf or GraphQL file; the first two also against their workspace's rules file, else the built-in rules (on this machine; no daemon)
  completion bash|zsh           Print a shell completion script (source it from your profile)
  tui                           Open the terminal dashboard (early preview)
${readLines.join('\n')}
${writeLines.join('\n')}
${execLines.join('\n')}
  request authorize <name-or-uid> Acquire the request's OAuth 2.0 token here (device code: approve on any device)
${mockLines.join('\n')}
${runLines.join('\n')}

Options:
  --daemon <url>            Daemon URL (default ${DEFAULT_DAEMON_URL}; env ${DAEMON_URL_ENV})
  --token <secret>          Paired daemon token (env ${TOKEN_ENV}; oh login or oh connect persists one)
  --label <name>            login only: how the server's page names this device (up to 64 characters)
  --workspace <id>          Target workspace (default: the daemon's active workspace)
  --json                    Emit the tool result's JSON payload verbatim
  --limit <n>               activity / mock calls: max entries (default 50)
  --none                    env switch only: select "No environment"
  --collection <uid>        vars set only: target that collection's variable scope
  --secret                  vars set only: store the value as a masked secret
  --env <name-or-uid>       request send / workflow run / run / mock start: resolve variables under it; workflow stop: its runs alone
  --port <n>                mock start only: answer on this port this once (0 lets the system pick)
  --method <method>         mock calls only: the calls of this HTTP method
  --status <class>          mock calls only: the calls answered 2xx, 3xx, 4xx or 5xx
  --path <text>             mock calls only: the calls whose path contains it
  --after <number>          mock calls only: the calls numbered after this one
  --offset <n>              mock calls only: rows to skip
  --unmasked                mock call only: the call as it came, bodies included (where the daemon host grants it)
  --reporter <format>       run / spec lint: human (default), json, or junit
  --output <file>           run / spec lint: write the report to a file (summary stays on stderr)
  --ruleset <file>          spec lint only: the rules file to check an OpenAPI or AsyncAPI file against (default: .spectral.yaml beside the nearest workspace.yaml above the file)
  --bail                    run only: stop at the first failure; the rest report skipped
  --channel <stable|beta>   upgrade only: release line to install from (persists like oh channel)
  --no-color                tui only: disable color output (NO_COLOR is honored too)
  --ascii                   tui only: ASCII borders and markers instead of unicode

Exit codes: 0 ok · 1 operation failed · 2 usage · 3 daemon unreachable or MCP disabled · 4 auth/tier denied
            130 interrupted (Ctrl-C while a command waits on the daemon; a going workflow run is stopped there)
            143 terminated · 129 hung up (spec lint only: its check is ended with the command, as at 130)
`;
}

/**
 * A failure nothing caught — a throw off a timer, a stray rejected
 * promise — ends the command the way Node would (the message on
 * stderr, exit 1) after the error channel records it (the error
 * reports plan, fork 4). The exit waits for the capped flush, so the
 * report leaves before the process does; a disabled channel records
 * nothing and the exit is immediate.
 */
function installFatalHandlers(telemetry: CliProductTelemetry): void {
  const fatal = (kind: 'uncaught-exception' | 'unhandled-rejection', thrown: unknown): void => {
    telemetry.reportError({ kind, process: 'cli', error: describeThrownError(thrown) });
    console.error(`oh: ${thrown instanceof Error ? thrown.message : String(thrown)}`);
    process.exitCode = EXIT_OPERATION_FAILED;
    void telemetry.finish().finally(() => process.exit());
  };
  process.on('uncaughtException', (err) => fatal('uncaught-exception', err));
  process.on('unhandledRejection', (reason) => fatal('unhandled-rejection', reason));
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const [first] = argv;

  // `oh` as the rules' room, a second process of a check (`./rules-room`):
  // answered before every boot below, so the room reads no config,
  // counts no session and asks no feed.
  if (first === RULES_ROOM_WORD) {
    const { answerAsRulesRoom } = await import('./rules-room');
    await answerAsRulesRoom();
    return;
  }
  // The word anywhere else is a room started wrongly: a build whose
  // constant is wrong hands the word after a path (`./self-start`). It
  // is no room, and it does not go on as an ordinary `oh` either — a
  // room's environment was emptied, so a person's switches are not in
  // it. Refused here, above the boots, like the room.
  if (argv.includes(RULES_ROOM_WORD)) {
    console.error(`oh: ${RULES_ROOM_WORD} is oh's own first word`);
    process.exitCode = EXIT_USAGE;
    return;
  }

  // Anonymous usage counting (the telemetry plan §2) and crash and error
  // reports (the error reports plan, fork 4): one invocation is one
  // session on both channels. The exit flush in the finally is
  // best-effort and abort-capped, so telemetry can never change a
  // command's outcome or hold it open.
  const telemetry = await bootCliProductTelemetry();
  installFatalHandlers(telemetry);
  // Update availability notify (the distribution plan §5): prints from
  // the 24h cache only, TTY-and-flag gated; the ≤1/day feed refresh
  // rides in the background and is capped in the exit flush like the
  // telemetry channel — it can never change a command's outcome.
  // stderr.write, not console.error: bun paints console.error red on a
  // TTY, which would make the normal availability line loud by accident.
  const updateNotify = await bootUpdateNotify(argv);
  // Background self-update: when the daily cache shows a newer release
  // on a self-managed binary install, a detached `oh upgrade` swaps the
  // binary behind this command and the NEXT invocation launches the new
  // version. Its in-progress line replaces the "run: oh upgrade" nudge;
  // both print only under the notify line's TTY/flag gates.
  const autoUpgradeLine = await maybeSpawnAutoUpgrade(argv);
  if (updateNotify.line !== null) process.stderr.write(`${autoUpgradeLine ?? updateNotify.line}\n`);
  try {
    await runCommand(argv, first, telemetry);
  } finally {
    await telemetry.finish();
    await updateNotify.finish();
  }
}

async function runCommand(argv: string[], first: string | undefined, telemetry: CliProductTelemetry): Promise<void> {
  if (first === '--version' || first === '-v') {
    console.log(CLI_VERSION);
    return;
  }
  if (first === undefined || first === 'help' || first === '--help' || first === '-h') {
    console.log(usage());
    return;
  }

  if (first === 'completion') {
    console.log(completionScript(argv[1]));
    return;
  }

  if (first === 'run') {
    await runRunCommand(argv);
    return;
  }

  if (first === 'tui') {
    await runTui(
      { input: process.stdin, output: process.stdout, errorOutput: process.stderr, proc: process },
      { argv: argv.slice(1), env: process.env },
    );
    return;
  }

  let lines: string[];
  if (first === 'status') {
    lines = await commandStatus(argv.slice(1));
  } else if (first === 'login') {
    lines = await commandLogin(argv.slice(1));
  } else if (first === 'connect') {
    lines = await commandConnect(argv.slice(1));
  } else if (first === 'channel') {
    lines = await commandChannel(argv.slice(1));
  } else if (first === 'autoupdate') {
    lines = await commandAutoUpdate(argv.slice(1));
  } else if (first === 'changelog') {
    lines = commandChangelog(argv.slice(1));
  } else if (first === 'spec' && argv[1] === 'lint') {
    // Loaded on demand: a spec's readers and the rules' process are this command's alone.
    const { commandSpecLint } = await import('./spec-lint/command');
    lines = await commandSpecLint(argv.slice(2));
  } else if (first === 'upgrade') {
    lines = await commandUpgrade(argv.slice(1));
  } else if (first === 'request' && argv[1] === 'authorize') {
    lines = await commandRequestAuthorize(argv.slice(2));
  } else {
    const readSpec = findReadCommand(first, argv[1]);
    const toolSpec = readSpec
      ? undefined
      : (findWriteCommand(first, argv[1]) ?? findExecCommand(first, argv[1]) ?? findMockCommand(first, argv[1]));
    if (readSpec) {
      lines = await runReadCommand(readSpec, argv);
    } else if (toolSpec) {
      // The API-client activation signal (the telemetry v2 plan §4): a
      // send is counted as the gesture, whatever the daemon answers.
      if (toolSpec.tool === 'requests_send') telemetry.track({ name: 'request_sent', protocol: 'http' });
      lines = await runToolCommand(toolSpec, argv);
    } else {
      console.log(usage());
      process.exitCode = EXIT_USAGE;
      return;
    }
  }
  for (const line of lines) {
    console.log(line);
  }
}

main().catch((err: unknown) => {
  // A failed send/run under --json still owes stdout the payload (the machine contract).
  if (err instanceof OperationFailedError && err.stdout !== undefined) {
    for (const line of err.stdout) {
      console.log(line);
    }
  }
  console.error(`oh: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = exitCodeFor(err);
});
