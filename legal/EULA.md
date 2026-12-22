# OpenHeaders — End User License Agreement

**Effective date: December 22, 2026**

This End User License Agreement (the "Agreement") is a legal agreement
between you (an individual or a legal entity, "you") and **Bithub Team
SRL**, a company incorporated under the laws of Romania ("Bithub Team",
"we", "us"), covering the OpenHeaders software: the desktop
application, the browser extensions, the Server (server daemon), the
command-line tools, the MCP server, and the web application, together
with their documentation (collectively, the "Software").

By installing or using the Software you agree to this Agreement. If you
do not agree, do not install or use the Software.

## 1. Definitions

- **Active User** — a user record in an active (non-deactivated) state
  in a Server deployment's user directory.
- **Free Tier** — use of the Software without a License File, limited
  to 6 Active Users per Server deployment.
- **Individual Seat License** — a License File issued to a named
  individual (the "holder") that records the holder's email address
  and admits that individual, and only that individual, as one Active
  User in a Server deployment that has reached its seat limit.
- **License File** — a cryptographically signed artifact issued by
  Bithub Team that records the number of paid Seats and the validity
  period.
- **Seat** — the right for one Active User to be provisioned in a
  Server deployment. Every user holds a Seat until deactivated, signed
  in or not.
- **Seat limit** — the number of Seats a Server deployment has: 6 free
  Seats, plus the paid Seats recorded in its License File, if any.

## 2. License grant

Subject to this Agreement, Bithub Team grants you a non-exclusive,
non-transferable, worldwide license to install and use the Software:

- **Free Tier:** free of charge, for personal or internal business
  purposes, on any number of devices, with up to 6 Active Users per
  Server deployment. The Free Tier is not a trial and does not expire.
- **Paid subscription (Team / Enterprise):** for the number of paid
  Seats recorded in your License File, in addition to the 6 free
  Seats, for the validity period it records. The first 6 Seats of a
  Server deployment are free of charge on every plan; payment covers
  the paid Seats only. A paid subscription is not required to use any
  capability included in the Free Tier.
- **Individual seat:** where a Server deployment has reached its seat
  limit, an Individual Seat License admits its holder as one
  additional Active User of that deployment. An Individual Seat
  License admits only the individual whose email address it records,
  and may be redeemed on **one Server deployment at a time**. Whether
  a deployment accepts individual seats is at its operator's
  discretion. If an Individual Seat License lapses, Section 3 applies:
  the holder is never removed from a deployment they were already
  admitted to.

## 3. License Files, verification, and lapse

The Software verifies License Files entirely offline. Self-serve
License Files are renewed automatically over a documented,
publicly-specified network call; enterprise License Files may be
delivered and renewed manually for offline or air-gapped use.

If a subscription lapses or a License File expires, the Software
**never locks you out and never withholds your data**: after a grace
period, seat limits revert to the Free Tier for newly provisioned
users only. Existing users continue to sign in and existing data
remains fully accessible and exportable.

## 4. Restrictions

You may not, except to the extent a restriction is not permitted by
applicable mandatory law (including Articles 5 and 6 of Directive
2009/24/EC on the legal protection of computer programs):

- distribute, sell, rent, lease, sublicense, or otherwise make the
  Software available to third parties, including as a hosted or
  managed service offered to third parties;
- modify, adapt, translate, or create derivative works of the
  Software;
- reverse engineer, decompile, or disassemble the Software;
- circumvent, disable, or tamper with license verification or seat
  enforcement, or forge, alter, or share License Files beyond the
  deployment or individual they were issued for;
- remove or alter proprietary notices in or on the Software.

Making the Software available to users within your own organization
(including contractors working for your organization) is internal use,
not distribution.

## 5. Ownership

The Software is licensed, not sold. Bithub Team and its licensors
retain all right, title, and interest in and to the Software. Your
configurations, rules, workspaces, recordings, and all other data you
create with the Software are yours; this Agreement grants Bithub Team
no rights over them.

## 6. Third-party components

The Software incorporates third-party open-source components, which
are provided under their own license terms. The applicable notices and
license texts are distributed with the Software. This Agreement does
not limit any rights you hold under those licenses.

## 7. Privacy

The Software collects no personal data and no user content. The
browser extensions, the desktop application, and the command-line
tools count anonymous feature usage and report crashes and unexpected
errors, over documented, publicly specified payloads that are
structurally limited to a fixed vocabulary and grammar — they cannot
carry URLs, headers, traffic, configurations, error messages, or
identity — are disclosed in this Agreement, the Privacy Policy, and
the product documentation, and can each be disabled with a single
setting. Usage counts carry a random install identifier that is never
derived from your device, network, or any account and is deleted when
usage counting is turned off; crash and error reports carry no install
identifier. The Server, the web application, and the MCP server send
no telemetry. All other outbound connections are to documented
endpoints (license renewal, update checks, notification manifests,
release notes) with publicly specified payloads, plus destinations you
configure yourself. See the
[OpenHeaders Privacy Policy](https://openheaders.com/privacy/) and the
published
[wire-transparency documentation](https://openheaders.com/wire-transparency/).

## 8. Updates

The Software checks for updates anonymously and may download an
available update in the background; you can turn both off in its
settings. A running application is never restarted to apply an update
without your action: installation happens when you choose "Update &
Restart" or "Restart to install", or when the application next quits.
The command-line tool may replace its own executable between
invocations on installations it manages itself (disable with
`oh autoupdate off`); the Server performs unattended updates only
where you have explicitly enabled them.
Installations owned by an app store or package manager are updated by
that channel. Updates you install are covered by this Agreement unless
they are accompanied by a revised agreement.

## 9. Warranty disclaimer

The Software is provided **"as is"** and, to the maximum extent
permitted by applicable law, without warranties of any kind, whether
express, implied, statutory, or otherwise, including implied
warranties of merchantability, fitness for a particular purpose, and
non-infringement. If you are a consumer, this section does not affect
statutory warranty rights that cannot be waived by contract.

## 10. Limitation of liability

To the maximum extent permitted by applicable law, Bithub Team shall
not be liable for indirect, incidental, special, consequential, or
punitive damages, or for loss of profits, revenue, data, or business
opportunity, arising out of or related to this Agreement or the
Software. Bithub Team's total aggregate liability shall not exceed the
amounts you paid for the Software in the 12 months preceding the
event giving rise to the claim, or EUR 50 if you paid nothing.
Nothing in this Agreement excludes or limits liability that cannot be
excluded or limited under applicable law, including liability for
intent (dol) or gross negligence, or for death or personal injury
caused by negligence.

## 11. Term and termination

This Agreement remains in force while you use the Software. It
terminates automatically if you materially breach it and do not cure
the breach within 30 days of notice. On termination you must stop
using the Software and destroy your copies; Sections 5, 9, 10, and 12
survive. A subscription lapse is not a termination — it is handled
exclusively by Section 3.

## 12. Governing law and disputes

This Agreement is governed by the laws of Romania, excluding its
conflict-of-law rules. Disputes are subject to the competent courts of
Romania. If you are a consumer residing in the European Union, you
also benefit from any mandatory provisions of the law of your country
of residence and may bring proceedings there.

## 13. General

This Agreement is the entire agreement regarding the Software and
supersedes prior agreements on the subject. If a provision is held
unenforceable, the remainder stays in effect. A failure to enforce a
provision is not a waiver. You may not assign this Agreement without
our consent; assignment as part of a merger or sale of your business
is permitted with notice.

## 14. Contact

Bithub Team SRL — contact@openheaders.com — https://openheaders.com
