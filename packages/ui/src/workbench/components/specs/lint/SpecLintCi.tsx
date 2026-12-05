/**
 * The Lint panel's "CI" view — a picker of pipeline providers over the
 * file that checks the spec in that provider's pipeline (`spec-lint-ci`),
 * around the Command view's own line: the file under its name, and its
 * copy mark. The panel holds the provider picked, so it stays picked
 * while the spec's tab is open.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { EncodingPicker, type EncodingPickerOption } from '../../shared/EncodingPicker';
import type { SpecLintCommandProps } from './SpecLintCommand';
import SpecLintCopyBlock from './SpecLintCopyBlock';
import {
  SPEC_LINT_CI_PROVIDERS,
  type SpecLintCiProviderId,
  specLintCiFileName,
  specLintCiSnippet,
} from './spec-lint-ci';
import { specLintCommandLine } from './spec-lint-command';

const PROVIDER_OPTIONS: ReadonlyArray<EncodingPickerOption<SpecLintCiProviderId>> = SPEC_LINT_CI_PROVIDERS.map(
  ({ id, name }) => ({ value: id, label: name }),
);

const BLOCK_IDS = {
  block: 'spec-lint-ci-file',
  held: 'spec-lint-ci-held',
  copy: 'spec-lint-ci-copy',
};

export interface SpecLintCiProps extends SpecLintCommandProps {
  provider: SpecLintCiProviderId;
  onProviderChange: (provider: SpecLintCiProviderId) => void;
}

const SpecLintCi: React.FC<SpecLintCiProps> = ({ specPath, rootFileName, provider, onProviderChange }) => {
  const t = useT();
  const { line, namesFile } = specLintCommandLine(specPath, rootFileName);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} data-testid="spec-lint-ci">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span>{t('workbench.editors.spec.lint.ci.provider')}</span>
        <EncodingPicker
          value={provider}
          options={PROVIDER_OPTIONS}
          onChange={onProviderChange}
          testId="spec-lint-ci-provider"
        />
      </div>
      <SpecLintCopyBlock
        text={specLintCiSnippet(provider, line)}
        fileName={specLintCiFileName(provider)}
        namesFile={namesFile}
        ids={BLOCK_IDS}
      />
    </div>
  );
};

export default SpecLintCi;
