import { EDITOR_SIZE_STEPS } from '@openheaders/ui/workbench/components/editor-sizes/steps';
import {
  SPEC_SIZE_STEP,
  specCodeSize,
  specSizeVars,
} from '@openheaders/ui/workbench/components/panels/spec-preview/spec-card-sizes';
import { describe, expect, it } from 'vitest';

describe('the sizes a spec surface is drawn at', () => {
  it('reads every size from the app’s step, and none of its own', () => {
    const { dense, compact } = EDITOR_SIZE_STEPS;
    expect(specSizeVars(dense)).toEqual({
      '--oh-spec-text': `${dense.cellText}px`,
      '--oh-spec-small': `${dense.headerActionText}px`,
      '--oh-spec-control': `${dense.control}px`,
      '--oh-spec-row-pad': `${(dense.row - dense.cellText * 1.4) / 2}px`,
      '--oh-spec-fact-pad': `${dense.bandPadding}px`,
      fontSize: 'var(--oh-spec-text)',
      lineHeight: 1.4,
    });
    // Another step is another set of sizes: nothing is fixed here.
    expect(specSizeVars(compact)['--oh-spec-text']).toBe('12px');
    expect(specSizeVars(compact)['--oh-spec-control']).toBe('24px');
  });

  it('sets a value read as code in the step’s smaller text, on a whole number of px a line', () => {
    const { dense, compact } = EDITOR_SIZE_STEPS;
    expect(specCodeSize(dense)).toEqual({ fontSize: dense.headerActionText, lineHeight: 14 });
    expect(specCodeSize(compact)).toEqual({ fontSize: compact.headerActionText, lineHeight: 15 });
  });

  it('draws every spec surface at the tightest step', () => {
    expect(SPEC_SIZE_STEP).toBe('dense');
    expect(EDITOR_SIZE_STEPS[SPEC_SIZE_STEP].cellText).toBe(11);
  });
});
