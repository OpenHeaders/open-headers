/**
 * The marks of the row over a spec's text, each at the one size the
 * row's picker has, in every spec: what the text is (its format and the
 * version it declares) and what it is written in.
 *
 * A mark that says a fact alone is no press: it has the picker's box and
 * letters, and neither its chevron nor its hover (`SpecPlainMark`). The
 * format's mark is the picker itself on a text that can be upgraded
 * (`SpecFormatMark`): it shows what the text is, and its other line
 * asks for the upgrade — as the syntax mark beside it asks for the
 * other syntax.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { theme } from 'antd';
import type React from 'react';
import { EncodingPicker, type EncodingPickerOption } from '../shared/EncodingPicker';

/** The picker's own letters: one size down from the page's. */
const MARK_FONT_SIZE = 12;

export const SpecPlainMark: React.FC<{ testId: string; children: React.ReactNode }> = ({ testId, children }) => {
  const { token } = theme.useToken();
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        boxSizing: 'border-box',
        height: token.controlHeightSM,
        paddingInline: token.paddingXS - token.lineWidth,
        borderRadius: token.borderRadiusSM,
        background: token.colorBgTextActive,
        color: token.colorText,
        fontSize: MARK_FONT_SIZE,
        whiteSpace: 'nowrap',
      }}
      data-testid={testId}
    >
      {children}
    </span>
  );
};

type FormatPick = 'current' | 'upgrade';

interface SpecFormatMarkProps {
  /** The spec's format as its text says it: its family's name and the version the text declares. */
  label: string;
  /** The format the text can be upgraded to, as a mark says it; null for a text no upgrade is offered for. */
  upgradeTo: string | null;
  onUpgrade: () => void;
  testId: string;
}

export const SpecFormatMark: React.FC<SpecFormatMarkProps> = ({ label, upgradeTo, onUpgrade, testId }) => {
  const t = useT();
  if (upgradeTo === null) return <SpecPlainMark testId={testId}>{label}</SpecPlainMark>;
  const options: ReadonlyArray<EncodingPickerOption<FormatPick>> = [
    { value: 'current', label },
    { value: 'upgrade', label: t('workbench.editors.spec.upgrade.pick', { format: upgradeTo }) },
  ];
  return (
    <EncodingPicker
      value="current"
      options={options}
      onChange={(picked) => {
        if (picked === 'upgrade') onUpgrade();
      }}
      testId={testId}
    />
  );
};
