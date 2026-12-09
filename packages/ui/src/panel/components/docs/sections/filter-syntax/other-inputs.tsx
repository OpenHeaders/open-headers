/**
 * Filter Syntax › Other filter inputs — what the detail tabs' own filter
 * inputs take, and what the plain ones match.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { DocParagraph } from '@openheaders/ui/shared/docs/shared';
import { TEXT_MATCH_GLYPHS } from '@openheaders/ui/shared/search';

export function FilterOtherInputsSection() {
  const t = useT();
  return (
    <div>
      <DocParagraph>
        {t('panel.docs.filterSyntax.otherIntroPrefix')} <code>-</code>{' '}
        {t('panel.docs.filterSyntax.otherIntroSuffix')}
      </DocParagraph>
      <DocParagraph>
        <strong>{t('panel.inspector.sections.headers')}</strong> — <code>name:cookie</code>,{' '}
        <code>value:no-cache</code>, <code>is:rule</code>, <code>is:security</code>,{' '}
        <code>is:overridable</code>, <code>is:request</code> / <code>is:response</code>.
      </DocParagraph>
      <DocParagraph>
        <strong>{t('panel.inspector.sections.cookies')}</strong> — <code>name:sess</code>,{' '}
        <code>value:</code>, <code>domain:</code>, <code>path:</code>, <code>is:secure</code>,{' '}
        <code>is:samesite-none</code>,{' '}
        <code>is:third-party</code>, <code>is:problem</code>.
      </DocParagraph>
      <DocParagraph>
        <strong>{t('panel.inspector.sections.initiator')}</strong> — <code>is:failed</code>,{' '}
        <code>is:third-party</code>, <code>type:js</code>, <code>status:404</code>, <code>size:&gt;50kb</code>.
      </DocParagraph>
      <DocParagraph>
        <strong>{t('panel.docs.filterSyntax.otherPlainGroup')}</strong> —{' '}
        {t('panel.docs.filterSyntax.otherPlainBody')}
      </DocParagraph>
      <DocParagraph>
        <strong>{t('panel.toolWindows.search')}</strong> — {t('panel.docs.filterSyntax.otherSearchPrefix')}{' '}
        <code>{TEXT_MATCH_GLYPHS.regexMode}</code>
        {t('panel.docs.filterSyntax.otherSearchMiddle')}{' '}
        <em>
          {t('panel.toolWindows.network')} / {t('panel.toolWindows.storage')} / {t('panel.toolWindows.console')}
        </em>{' '}
        {t('panel.docs.filterSyntax.otherSearchSuffix')}
      </DocParagraph>
    </div>
  );
}
