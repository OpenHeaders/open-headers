/**
 * The Lint panel's "CI" tab — a picker of pipeline providers over the
 * file that checks the spec in that provider's pipeline (`spec-lint-ci`),
 * around the Command tab's own line, and a Copy. The provider picked
 * stays picked while the spec's tab is open.
 */

import { theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { EncodingPicker, type EncodingPickerOption } from '../../shared/EncodingPicker';
import type { SpecLintCommandProps } from './SpecLintCommand';
import SpecLintCopyBlock from './SpecLintCopyBlock';
import {
  SPEC_LINT_CI_PROVIDER_IDS,
  SPEC_LINT_CI_PROVIDERS,
  type SpecLintCiProviderId,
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

const SpecLintCi: React.FC<SpecLintCommandProps> = ({ specPath, rootFileName }) => {
  const { token } = theme.useToken();
  const [provider, setProvider] = useState<SpecLintCiProviderId>(SPEC_LINT_CI_PROVIDER_IDS[0]);
  const { line, namesFile } = specLintCommandLine(specPath, rootFileName);

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: token.colorTextSecondary }}
      data-testid="spec-lint-ci"
    >
      <div>
        <EncodingPicker
          value={provider}
          options={PROVIDER_OPTIONS}
          onChange={setProvider}
          testId="spec-lint-ci-provider"
        />
      </div>
      <SpecLintCopyBlock text={specLintCiSnippet(provider, line)} namesFile={namesFile} ids={BLOCK_IDS} />
    </div>
  );
};

export default SpecLintCi;
