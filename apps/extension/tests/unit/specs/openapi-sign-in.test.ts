/**
 * What a security scheme of an OpenAPI 3.2 text says more of itself —
 * on its own card, in every way to sign in that names it, and where a
 * page ticks it.
 *
 * Pins the contract: a scheme that says it is no longer to be used
 * reads so on its card, which says where the word is written for a page
 * that ticks it — and so does one that does not say it — and the word
 * is no plain field there; a way that names the scheme says so of it,
 * the document's and an operation's alike. The word is one a text says
 * by reading true: written as the scheme's last line, and gone with it.
 * The device flow is a flow of its scheme's card as any other, its two
 * addresses and the scopes it grants; where its authorization server's
 * metadata is read is a plain value of the card. The same text declared
 * as 3.1 says none of it: no scheme is deprecated, on its card or in a
 * way, and the keyword reads as any the card has no reading of.
 */

import { openApiFlagAt } from '@openheaders/ui/workbench/components/specs/openapi-flags';
import { openApiHeldAt } from '@openheaders/ui/workbench/components/specs/openapi-places';
import { buildSpecCardOf, readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import type { SpecCard, SpecCardSection } from '@openheaders/ui/workbench/components/specs/spec-card-shapes';
import { planSpecEntry, type SpecPartEntry } from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { ORDER_SIGN_IN_31, ORDER_SIGN_IN_32 } from '../../__fixtures__/openapi-order-sign-in';

const scheme = (name: string) => `securityScheme:${name}`;
const written = (name: string, ...more: string[]) => ['components', 'securitySchemes', name, ...more];

const LIST = 'operation:/orders:get';
const PLACE = 'operation:/orders:post';

function cardOf(text: string, outlineKey: string): SpecCard {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the text has no outline');
  const card = buildSpecCardOf(readSpecCardSource(text, 'openapi-3.1', groups), outlineKey);
  if (card === null) throw new Error(`the text has no part ${outlineKey}`);
  return card;
}

/** The names of the plain fields a card says under no heading. */
function plainFields(card: SpecCard): string[] {
  return card.sections.flatMap((section) =>
    section.kind === 'fields' && section.heading === null ? section.fields.map((field) => field.name) : [],
  );
}

/** The ways a card says a call may sign in, each the schemes it names with whether each is no longer to be used. */
function waysOf(card: SpecCard): [name: string, deprecated: boolean][][] {
  const section = card.sections.find((one): one is Extract<SpecCardSection, { kind: 'ways' }> => one.kind === 'ways');
  if (section === undefined) throw new Error('the card says no way to sign in');
  return section.ways.map((way) => way.schemes.map((named) => [named.name, named.deprecated === true]));
}

function changed(text: string, entry: SpecPartEntry): string | null {
  const made = planSpecEntry(text, 'openapi-3.1', 'yaml', entry);
  if (made === null) return null;
  const end = made.kind === 'add' ? made.plan.offset : made.plan.end;
  return text.slice(0, made.plan.offset) + made.plan.text + text.slice(end);
}

describe('a security scheme of a 3.2 text that is no longer to be used', () => {
  it('reads so on its card, which says where the word is written, and is no plain field there', () => {
    const legacy = cardOf(ORDER_SIGN_IN_32, scheme('legacy'));
    expect(legacy.deprecated).toBe(true);
    expect(legacy.deprecatedSaidAt).toEqual(written('legacy', 'deprecated'));
    expect(plainFields(legacy)).toEqual(['scheme']);
  });

  it('is one a page can say of a scheme that does not say it yet', () => {
    const device = cardOf(ORDER_SIGN_IN_32, scheme('device'));
    expect(device.deprecated).toBe(false);
    expect(device.deprecatedSaidAt).toEqual(written('device', 'deprecated'));
  });

  it('is said of it by every way that names it: the document’s under an operation that writes no list, and the document’s own', () => {
    expect(waysOf(cardOf(ORDER_SIGN_IN_32, LIST))).toEqual([[['legacy', true]], [['device', false]]]);
    expect(waysOf(cardOf(ORDER_SIGN_IN_32, 'security:0'))).toEqual([[['legacy', true]]]);
    expect(waysOf(cardOf(ORDER_SIGN_IN_32, PLACE))).toEqual([[['device', false]]]);
  });

  it('is a word the text says by reading true: the scheme’s last line, gone with it', () => {
    expect(openApiHeldAt(written('device'))).toBe('securityScheme');
    expect(openApiFlagAt(written('device', 'deprecated'))).toBe(true);
    expect(openApiFlagAt(written('device', 'flows', 'deprecated'))).toBe(false);
    const said = changed(ORDER_SIGN_IN_32, { path: written('device', 'deprecated'), held: true });
    expect(said).toBe(
      ORDER_SIGN_IN_32.replace(
        "            'orders:write': Place orders\n",
        "            'orders:write': Place orders\n      deprecated: true\n",
      ),
    );
    expect(changed(said ?? '', { path: written('device', 'deprecated'), held: false })).toBe(ORDER_SIGN_IN_32);
    expect(changed(ORDER_SIGN_IN_32, { path: written('legacy', 'deprecated'), held: false })).toBe(
      ORDER_SIGN_IN_32.replace('      scheme: basic\n      deprecated: true\n', '      scheme: basic\n'),
    );
  });
});

describe('what a scheme of OAuth 2.0 of a 3.2 text says more', () => {
  it('is the device flow, a flow of its card as any other: its two addresses, then the scopes it grants', () => {
    const device = cardOf(ORDER_SIGN_IN_32, scheme('device'));
    const flows = device.sections.flatMap((section) => {
      const { heading } = section;
      if (section.kind !== 'parts' || heading?.kind !== 'text') return [];
      return [
        [
          heading.text,
          section.sections.map((said) => (said.kind === 'fields' ? said.fields.map((field) => field.name) : [])),
        ],
      ];
    });
    expect(flows).toEqual([
      [
        'deviceAuthorization',
        [
          ['deviceAuthorizationUrl', 'tokenUrl'],
          ['orders:read', 'orders:write'],
        ],
      ],
    ]);
  });

  it('is where its authorization server’s metadata is read, a plain value of its card', () => {
    expect(plainFields(cardOf(ORDER_SIGN_IN_32, scheme('device')))).toEqual(['oauth2MetadataUrl']);
  });
});

describe('the same text declared as 3.1', () => {
  it('has no scheme that is no longer to be used: the keyword reads as any its card has no reading of', () => {
    const legacy = cardOf(ORDER_SIGN_IN_31, scheme('legacy'));
    expect(legacy.deprecated).toBe(false);
    expect(legacy.deprecatedSaidAt).toBeUndefined();
    expect(plainFields(legacy)).toEqual(['scheme', 'deprecated']);
    expect(cardOf(ORDER_SIGN_IN_31, scheme('device')).deprecatedSaidAt).toBeUndefined();
  });

  it('has no way say it of a scheme', () => {
    expect(waysOf(cardOf(ORDER_SIGN_IN_31, LIST))).toEqual([[['legacy', false]], [['device', false]]]);
  });
});
