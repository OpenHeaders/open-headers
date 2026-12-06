/**
 * Filter Syntax › Match toggles — the three buttons inside every filter
 * input, and their keys. The page a filter box's `(i)` card opens.
 */

import { Card, Tag } from 'antd';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Anchor, DiagramFrame, DocParagraph } from '@openheaders/ui/shared/docs/shared';
import { TEXT_MATCH_GLYPHS } from '@openheaders/ui/shared/search';
import { FilterExample } from '../../filter-example';
import { useFilterToggleShortcuts } from '../../../filter-toggle-shortcuts';

const CARD_STYLE = { marginBottom: 8 } as const;

export function FilterTogglesSection() {
  const t = useT();
  const shortcuts = useFilterToggleShortcuts();
  return (
    <div>
      <DocParagraph>
        {t('panel.docs.filterSyntax.intro2Prefix')} (<code>{TEXT_MATCH_GLYPHS.matchCase}</code>{' '}
        {t('panel.docs.filterSyntax.intro2MatchCase')}, <code>{TEXT_MATCH_GLYPHS.wholeWord}</code>{' '}
        {t('panel.docs.filterSyntax.intro2WholeWord')}, <code>{TEXT_MATCH_GLYPHS.regexMode}</code>{' '}
        {t('panel.docs.filterSyntax.intro2Regex')}) {t('panel.docs.filterSyntax.intro2Middle')} <code>×</code>{' '}
        {t('panel.docs.filterSyntax.intro2Suffix')} {t('panel.docs.filterSyntax.intro2Kbd')}{' '}
        <code>{shortcuts.matchCase}</code> / <code>{shortcuts.wholeWord}</code> / <code>{shortcuts.regexMode}</code>{' '}
        {t('panel.docs.filterSyntax.intro2KbdSuffix')}
      </DocParagraph>
      <DocParagraph>
        {t('panel.docs.filterSyntax.togglesIntroPrefix')} <code>name:</code>/<code>value:</code>{' '}
        {t('panel.docs.filterSyntax.togglesIntroMiddle')} <code>is:</code>{' '}
        {t('panel.docs.filterSyntax.togglesIntroSuffix')}
      </DocParagraph>

      <Anchor id="filter-match-case">
        <Card
          title={t('panel.docs.filterSyntax.matchCaseTitle')}
          extra={
            <Tag>
              <code>
                {TEXT_MATCH_GLYPHS.matchCase} · {shortcuts.matchCase}
              </code>
            </Tag>
          }
          style={CARD_STYLE}
        >
          {t('panel.docs.filterSyntax.matchCase1Prefix')} <code>V1</code>{' '}
          {t('panel.docs.filterSyntax.matchCase1And')} <code>v1</code>{' '}
          {t('panel.docs.filterSyntax.matchCase1Suffix')}
          <DiagramFrame caption={t('panel.docs.filterSyntax.matchCaseCaption', { glyph: TEXT_MATCH_GLYPHS.matchCase })}>
            <FilterExample
              filter="Users"
              toggles={{ matchCase: true }}
              verdicts={[
                { id: 'users', pass: false, reason: 'URL says “users” — case differs' },
                { id: 'login', pass: false, reason: 'no match' },
                { id: 'app', pass: false, reason: 'no match' },
                { id: 'font', pass: false, reason: 'no match' },
                { id: 'pixel', pass: false, reason: 'no match' },
              ]}
            />
          </DiagramFrame>
        </Card>
      </Anchor>

      <Anchor id="filter-whole-word">
        <Card
          title={t('panel.docs.filterSyntax.wholeWordTitle')}
          extra={
            <Tag>
              <code>
                {TEXT_MATCH_GLYPHS.wholeWord} · {shortcuts.wholeWord}
              </code>
            </Tag>
          }
          style={CARD_STYLE}
        >
          {t('panel.docs.filterSyntax.wholeWord1Prefix')} <code>/</code>, <code>.</code>, <code>?</code>,{' '}
          <code>=</code> {t('panel.docs.filterSyntax.wholeWord1Suffix')}
          <DiagramFrame caption={t('panel.docs.filterSyntax.wholeWordCaption', { glyph: TEXT_MATCH_GLYPHS.wholeWord })}>
            <FilterExample
              filter="user"
              toggles={{ wholeWord: true }}
              verdicts={[
                { id: 'users', pass: false, reason: '“user” only appears inside “users”' },
                { id: 'login', pass: false, reason: 'no match' },
                { id: 'app', pass: false, reason: 'no match' },
                { id: 'font', pass: false, reason: 'no match' },
                { id: 'pixel', pass: false, reason: 'no match' },
              ]}
            />
          </DiagramFrame>
        </Card>
      </Anchor>

      <Anchor id="filter-regex">
        <Card
          title={t('panel.docs.filterSyntax.regexTitle')}
          extra={
            <Tag color="purple">
              <code>
                {TEXT_MATCH_GLYPHS.regexMode} · {shortcuts.regexMode}
              </code>
            </Tag>
          }
          style={CARD_STYLE}
        >
          {t('panel.docs.filterSyntax.regex1')}
          <DiagramFrame caption={t('panel.docs.filterSyntax.regexCaption')}>
            <FilterExample
              filter="\.(js|woff2)$"
              toggles={{ regexMode: true }}
              verdicts={[
                { id: 'users', pass: false, reason: 'ends in a query string' },
                { id: 'login', pass: false, reason: 'ends in “login”' },
                { id: 'app', pass: true },
                { id: 'font', pass: true },
                { id: 'pixel', pass: false, reason: 'ends in “.gif”' },
              ]}
            />
          </DiagramFrame>
        </Card>
      </Anchor>
    </div>
  );
}
