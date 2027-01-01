# @openheaders/daemon

Standalone Open Headers daemon — the self-hosted back-end tier of
[Open Headers](https://openheaders.com). It runs the same sync engine as the
desktop app, headless: workspaces, rules, and live values served to the browser
extension, desktop app, and CLI over one WebSocket/HTTP bind.

Your machine, your LAN, a Raspberry Pi/NAS, or a VM you rent. No account, no
cloud relay, no telemetry, no phone-home — the daemon makes zero outbound
connections except ones you configure (an OIDC identity provider for SSO
login, if you set one up).

## Requirements

- macOS or Linux for the service lifecycle (`ohd install/start/stop`);
  any platform can run `ohd run` directly. No Node.js required —
  the binary is self-contained (Node 24+ only to build from source).

## Install

Each release ships `oh` as one self-contained executable per
platform/arch, built with Node's single-executable packaging
(`pnpm --filter @openheaders/daemon pack:sea` from a checkout, on the machine
you target). Everything is inside the binary — the bundled runtime, the CLI,
the daemon, the web app, and the compiled SQLite addon.

```sh
curl -fsSL https://updates.openheaders.com/install.sh | sh -s -- --with-daemon
```

The script verifies SHA-256 checksums and installs `oh` and `ohd` to
`~/.local/bin`; the same binaries are downloadable from the
[releases page](https://github.com/OpenHeaders/open-headers/releases).

On first use the binary unpacks the addon (and the web app) to
`<state dir>/sea/<build>/` — a native module can only load from disk — with
checksum-verified, crash-safe unpacking; set `OH_DAEMON_UNPACK_DIR` to move
that base. The service unit written by `ohd install` execs
`ohd run`, which also works standalone: it runs the daemon in the
foreground (Ctrl-C / SIGTERM shuts it down cleanly), which is handy under
container supervisors and for trying things out before installing a service
unit.

### Docker

Each release also publishes the daemon binary as a container image:

```sh
docker run -d -p 8137:8137 -v oh-data:/data ghcr.io/openheaders/ohd:latest
```

State lives in the `/data` volume; the daemon listens on `0.0.0.0:8137`
inside the container. Pin a version tag (they match the daemon's
`package.json` version) for reproducible deployments.

## Quick start

```sh
ohd install                 # write the user service unit (launchd/systemd)
ohd start
ohd status                  # the bind it holds, the join URLs, and the claim block
```

A fresh server has no users and no administrator. **The first browser to
reach it creates one** — open `http://127.0.0.1:8137/` on the machine that
runs it and fill in a name, an email and a password. Being on the server's
own machine is the proof that you are its operator; nothing is pasted into
the browser.

From any other machine the claim also asks for a **setup code**, which the
daemon prints at boot and `ohd status` repeats while the server stays
unclaimed:

```
! this server is unclaimed — the first browser to reach it creates the admin account
      http://127.0.0.1:8137/
      setup code 4KFP-9QW2-XM31 — needed from any machine but this one
      the code is minted per run: a restart replaces it, and claiming the server retires it
```

The code is minted per run and never written to disk, so every restart
replaces it and a successful claim retires it; a stale code is refused
exactly like a wrong one. On a headless box, forwarding loopback over SSH
(`ssh -L 8137:127.0.0.1:8137 you@server`) and claiming at
`http://127.0.0.1:8137/` needs no code at all — the daemon sees a loopback
peer and the browser sees a secure origin.

The claim gives that account a password, owner on every workspace the server
holds, and the server-admin role; it revokes every **unbound** token (see
below) and signs the new admin in. It is one-shot by state: once the
directory is non-empty the setup route refuses forever, and further accounts
come from the admin console or `ohd user add`.

The daemon binds `127.0.0.1:8137` by default — loopback only. To make it
LAN-reachable you must also say how the connection is protected: either a
TLS-terminating reverse proxy in front (see below), or an explicit
acknowledgment that cleartext on a trusted network is acceptable:

```sh
ohd install --bind-address 0.0.0.0 --allow-insecure-lan
ohd restart        # a running daemon keeps its old bind until restarted
```

Without one of the two, a `0.0.0.0` bind refuses to boot rather than serve
auth tokens and pairing secrets unencrypted by accident.

`ohd status` then reports the bind the running daemon actually holds and the
addresses clients join at — if it still shows the loopback bind, the running
service predates the change and `ohd restart` applies it. Once it reports the
LAN bind and clients still cannot connect, they are being stopped before the
daemon (which logs every connection it refuses): check that the host firewall
(`ufw`/`firewalld`) admits port 8137.

Credentials are required on every non-loopback connection. A person signs in
from their client through the browser: the daemon is the OAuth 2.0
authorization server for its own clients — the desktop app and the extension
run the authorization code grant with PKCE, `oh login` the device grant (a
short code and a link). The extension or the desktop app's **Sign in to a
server…**, or `oh login`, opens the server's consent page — a card in the
served web app where it can run (https or loopback), the server's own page
with the password form elsewhere — the page names the device and asks the
person to approve it with their password (or the identity provider), and the
client receives a session credential bound to them — no password ever reaches
a client. Tokens are for machines and for devices an admin sets up by hand:
minted from the admin console (Settings → Backends → Open admin console →
Paired devices) as a secret to paste or a pairing code to enter, or saved with
`oh connect --token` for the CLI.

`ohd show-token` stays for one case: the machine bootstrap for attaching a
native client to a headless box before any browser is involved. A token
minted that way with no `--user` is **unbound** — it resolves to the server
operator, with full administrative power — so claiming the server revokes
every unbound token and disconnects whatever was using it, rather than
leaving a standing way around the admin the claim just created. Bind it with
`ohd show-token --user <id-or-email>` if it should survive a later claim.

`install` persists the given flags into `daemon.json` and may be re-run at
any time to reconfigure — an omitted flag keeps its persisted value
(`--no-trusted-proxy` / `--no-allow-insecure-lan` clear the booleans), and
`ohd restart` applies the result. `ohd start` is a no-op while the service
already runs.

On Linux, `install` also enables the unit for boot and turns on user
lingering (`systemctl --user enable oh-daemon.service`,
`loginctl enable-linger`) so the daemon survives reboots and outlives the
SSH session that installed it; if either command needs privileges, the exact
manual command is printed instead. On macOS the LaunchAgent starts at login.

## Configuration

Precedence, highest first: argv → env → `daemon.json` → defaults.
`daemon.json` is the durable configuration — `ohd install` writes the flags
it is given into it, the service unit carries only `--config`, and every
`ohd` command (`status`, `show-token`, the daemon boot itself) reads the
same file.

| Flag | Env | `daemon.json` | Default |
| --- | --- | --- | --- |
| `--data-dir` | `OH_DAEMON_DATA_DIR` | `dataDir` | platform state dir |
| `--bind-address` | `OH_DAEMON_BIND_ADDRESS` | `bindAddress` | `127.0.0.1` |
| `--bind-port` | `OH_DAEMON_BIND_PORT` | `bindPort` | `8137` |
| `--log-level` | `OH_DAEMON_LOG_LEVEL` | `logLevel` | `info` |
| `--trusted-proxy` | `OH_DAEMON_TRUSTED_PROXY` | `trustedProxy` | `false` |
| `--allow-insecure-lan` | `OH_DAEMON_ALLOW_INSECURE_LAN` | `allowInsecureLan` | `false` |
| `--allowed-host` (repeatable) | `OH_DAEMON_ALLOWED_HOSTS` (comma-separated) | `allowedHosts` | none |
| `--web-root` | `OH_DAEMON_WEB_ROOT` | `webRoot` | `web/` beside the daemon bundle |
| `--config` | `OH_DAEMON_CONFIG` | — | `<data dir>/daemon.json` |
| — | `OH_DAEMON_OIDC_CLIENT_SECRET` | `oidc` (object, see below) | SSO off |
| — | `OH_DAEMON_AUDIT_RETENTION_DAYS` | `auditRetentionDays` | `90` |
| — | `OH_DAEMON_MOCKS_ADDRESS` | `mocksAddress` | none |
| — | `OH_DAEMON_MOCKS_PORT` | `mocksPort` | `8139` |
| — | `OH_DAEMON_WORKSPACES_DIR` | `workspacesDir` | `<data dir>/workspaces` |

Everything the daemon persists (`storage.json`, `oracle.db`, blobs) lives under
the data dir.

### Workspace folders

A workspace bound to a folder (Administration › Git) is bound beneath
`workspacesDir` alone: whoever binds one names a path of the server's machine
from a browser tab or another device, and no such path reaches the server's
own data, another program's files or a folder inside another workspace's. To
bind folders that stand elsewhere — a checkout on a volume of its own — name
that place as `workspacesDir`. A binding made before a change stays bound.

### Mocks

A server answers every mock it runs at **one address of its own**, a path a
mock (`https://mocks.example.com/orders-7f3k9q2m`) — never on the app's own
host and port. `mocksAddress` states that address as a caller writes it: a
host name of its own behind the proxy, or a port of its own where there is no
DNS (`http://192.168.1.20:8139`). The door for mocks listens on `mocksPort`
at the bind address; point the proxy's block for the mocks host name at it,
or publish it beside the app's port.

With no `mocksAddress` a server others reach takes no mock, and says so to
whoever connects. A server bound to `127.0.0.1` with no proxy before it needs
none: its mocks answer at `http://127.0.0.1:8139`.

## Settings

Runtime settings live in `storage.json` (not `daemon.json`). The CLI exposes
the MCP switches, all off by default:

```sh
ohd config set mcp.enabled true   # requires the daemon to be stopped
ohd config get mcp.enabled
ohd config list
```

Settable keys: `mcp.enabled`, `mcp.allowObserve`, `mcp.mockCallsUnmasked`,
`mcp.allowWrite`, `mcp.allowExecute`, `mcp.allowSecrets`,
`updates.autoUpdate`. With `mcp.allowObserve` on an agent reads the calls a
mock took with secrets as markers and no bodies; `mcp.mockCallsUnmasked` lets
an agent of someone who may edit the workspace open a call as it came. Bind and
network options are not settings — they persist through the `ohd install`
flags above. `config set` refuses while the daemon runs —
`storage.json` is single-writer, like `show-token`; a running daemon takes
settings changes from a connected admin surface instead. Reads work anytime.

## Web app

The daemon also serves the Open Headers web app — the same Workbench UI the
desktop app and extension run — as static files on its bind. Where you can
open it depends on the origin, because browsers withhold the cryptography
APIs the Workbench needs to mint its identity (`crypto.subtle`) on any plain
HTTP origin that is not loopback:

- **On the daemon's own machine**: `http://127.0.0.1:8137/` — always works.
- **From another machine**: only over HTTPS, i.e. behind a TLS-terminating
  reverse proxy (see below) at `https://<your-host>/`. A LAN URL like
  `http://<daemon-host>:8137/` loads but refuses to start, and says so.
- **Over an SSH tunnel** (`ssh -L 8137:127.0.0.1:8137 you@daemon-host`):
  `http://127.0.0.1:8137/` on the client machine — loopback to both the
  browser and the daemon, which is also why it can claim an unclaimed server
  with no setup code.

This is a browser rule, not a daemon one, and it applies to the served web
app alone: **the browser extension and the desktop app connect over
`ws://<daemon-host>:8137` from any machine on the network** with no TLS
involved — that is the normal way to use a headless LAN server, and it needs
no browser on the server at all.

Distributions built with the web bundle serve it out of the box; point
`--web-root` at a different built bundle to serve that instead. An explicitly
configured web root must contain an `index.html`, or the daemon refuses to
boot; without any web root the daemon runs headless-only and `/` answers 400
as before.

## SSO login (OIDC)

Team deployments can let users sign in to the served web app through an
OpenID Connect provider. Configure the provider in `daemon.json`:

```json
{
  "oidc": {
    "issuer": "https://sso.example.com",
    "clientId": "openheaders-daemon",
    "redirectOrigin": "https://oh.example.com",
    "autoProvision": false,
    "providerLabel": "Example SSO"
  }
}
```

Register `<redirectOrigin>/auth/oidc/callback` as the client's redirect URI
with the provider. For confidential clients, put the client secret in
`daemon.json` as `oidc.clientSecret` or (better) in the service environment as
`OH_DAEMON_OIDC_CLIENT_SECRET`; public clients need no secret — the flow
always runs PKCE. `redirectOrigin` may be omitted for single-hostname
deployments; the daemon then derives it from the request.

A successful login maps the provider's verified email onto a daemon user
(`ohd user add <name> --email <email>`) and mints a session token bound
to that user, expiring after the server-wide top-level `sessionTtlDays`
(default 30 — one policy for every session). Unknown emails are
refused unless `autoProvision` is `true`, which creates the user with zero
workspace grants — grant access with `ohd user grant`. Daemon-local
users, pairing, and operator-minted tokens keep working unchanged; SSO is
additive.

A server with an IdP configured is never "unclaimed" and never shows the
setup card — configuring the provider is itself an act of administration on
the box. No login mints the first administrator automatically, so grant it
once offline with `ohd user set-admin <id-or-email>` (daemon stopped);
everyone after that is a toggle in the console.

## Admission and rate limits

Every route on the bind enforces its own Origin/Host posture: `/mcp` refuses
any browser-originated request outright; the WebSocket sync route accepts
browser-extension origins and the daemon's own served origin; the pairing
page and the consent pages accept top-level navigations and same-origin form
posts, and the routes a client itself calls (the sign-in server's metadata at
`/.well-known/oauth-authorization-server`, the device grant's start, the token
and revocation endpoints, confirming a pairing code, the `/auth/*/meta` reads)
also accept the extension's own origin; the web app pages accept top-level
navigations and same-origin fetches; the sign-in and setup routes
(`/auth/oidc/*`, active only when configured; `/auth/password/*`;
`/auth/setup/*`, composed on every deployment) accept top-level navigations
and same-origin fetches, and their state refusals feed the failure budget —
a malformed-input 400 on the setup route deliberately does not, so a typo
cannot lock out the person claiming their own box; `/healthz` stays open.
Requests
addressed by a hostname the daemon doesn't answer as are refused on the
browser-facing routes — IP addresses, `localhost`, and mDNS `*.local` names
always work; anything else (a reverse-proxy domain, an intranet name) must be
declared with `--allowed-host`.

Failed token attempts — pairing-code guesses, codes the token endpoint does
not know, WebSocket auth rejections, and `/mcp` bearer failures — feed one
per-peer budget. A peer that crosses it is
blocked for a cool-down (HTTP 429 with `Retry-After`; upgrades refused), and
the daemon logs a single `peer throttled: … (peer=<addr>)` line at the
transition.

## Behind a reverse proxy (TLS)

TLS is reverse-proxy-first: terminate `wss://` at nginx or Caddy and forward
plain `ws://` to the daemon on loopback. The daemon can stay bound to
`127.0.0.1` when the proxy runs on the same machine — only the proxy is
reachable from outside.

```sh
ohd install --trusted-proxy --allowed-host oh.example.com
ohd restart
```

`--trusted-proxy` makes auth logs and rate limits use the client address the
proxy appends to `X-Forwarded-For` instead of the proxy's own; never set it
without a proxy in front, since clients could then spoof the header.
`--allowed-host` admits the proxy's domain on the browser-facing routes.

Caddy (automatic certificates, WebSocket upgrades and `X-Forwarded-For` are
handled by default):

```caddyfile
oh.example.com {
    reverse_proxy 127.0.0.1:8137
}
```

nginx:

```nginx
server {
    listen 443 ssl;
    server_name oh.example.com;
    ssl_certificate     /etc/ssl/oh.example.com.crt;
    ssl_certificate_key /etc/ssl/oh.example.com.key;

    location / {
        proxy_pass http://127.0.0.1:8137;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 300s;
    }
}
```

Clients then dial `wss://oh.example.com` with a paired token, exactly like a
LAN join.

## Audit log

Every permission decision — allowed or denied, over WebSocket sync or MCP —
is recorded durably in `oracle.db` with the acting user, capability,
workspace, decision and timestamp. Entries are kept for `auditRetentionDays`
(default 90; raise it for compliance retention — there is no upper cap) and
pruned hourly.

```sh
ohd audit list                             # newest first, 50 rows
ohd audit list --decision deny --since 7d
ohd audit list --actor alice@openheaders.com --workspace <id>
ohd audit export --since 2026-07-01 > audit.jsonl
```

`list` resolves actor names through the current user directory at view time;
`export` emits the raw rows as JSONL, oldest first. Both work while the
daemon runs — reads are lock-free. `--since`/`--until` take ISO date-times or
relative forms (`30m`, `24h`, `7d`).

## Metrics

`GET /metrics` on the daemon's bind returns a JSON snapshot of operational
state: version and uptime, bind lifecycle, connected peers (same-device vs
LAN), workspace count, per-subsystem status, stored mutations (total and
last 24h), audit decision counts, and the observability ring size. The
route is read-only and token-gated — every request presents a paired token,
loopback included, validated against the same ledger as WebSocket sync and
MCP. The numbers are the server's own, so the token must be an
administrator's, or an unbound one (it acts as the server operator); any
other person's token is answered `403`.

```sh
ohd status                                  # liveness only (no token)
ohd status --verbose --token oh_…           # + /metrics, human-formatted
OH_DAEMON_TOKEN=oh_… ohd status --verbose   # token via environment

curl -H "Authorization: Bearer oh_…" http://127.0.0.1:8137/metrics
```

Browser-originated requests are refused outright (same posture as `/mcp`),
and a wrong token counts toward the per-peer rate limit.

## Backup and restore

A backup is a plain directory snapshot of the daemon's state —
`storage.json`, `oracle.db` (copied through SQLite's online backup API, so
the file is consistent even if a crash left an uncheckpointed WAL), and
`blobs/` — plus a `manifest.json` with sha256 checksums. Config
(`daemon.json`) and logs are not state and stay out of the snapshot.

```sh
ohd stop
ohd backup ~/backups/oh-2026-07-10     # defaults to ./openheaders-daemon-backup-<timestamp>
ohd start

ohd restore ~/backups/oh-2026-07-10    # verifies every checksum first
ohd restore ~/backups/oh-2026-07-10 --force   # replace existing state
```

Both commands require the daemon to be stopped — a snapshot copied under a
live daemon would tear across the three stores. Restore verifies the
manifest before touching anything, refuses over existing state without
`--force`, and replaces state wholesale (stale WAL sidecars and leftover
blobs are dropped — a restore is a rewind, not a merge).

## Logs

One line per event: `<ISO timestamp> <LEVEL> [scope] message`. Authentication
rejections include the peer address and reason on a single line, so log
scanners can match them directly.

## License

Apache License 2.0 — see `LICENSE` at the repository root. Official
binaries are distributed under the End User License Agreement
(`legal/EULA.md`); paid plans only add team seats above the free tier.
