/**
 * "In Rule / Request / Template" view — the variables the focused entity
 * actually references, each resolved against every scope. Rendered as the
 * same Variable | Value table the "All scopes" view uses, with a leading
 * scope-glyph column so each row shows which scope it resolved from, plus
 * a resolved/unresolved summary and the structured resolution-error list.
 * A reference that waits for a run — a live variable that holds no
 * value yet, and in a request a step's capture — is counted on a line of
 * its own, in the tone its reference wears.
 */

import { hasNoValueYet, type ResolutionError, waitsForRun } from '@openheaders/core/variables';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Typography, theme } from 'antd';
import { ResolutionErrorList } from './ResolutionErrorList';
import type { DisplayVariable, ScopeKind } from './types';
import { VariableTable } from './VariableTable';

const { Text } = Typography;

interface InContextViewProps {
  vars: DisplayVariable[];
  errors: ResolutionError[];
  scopeKind: ScopeKind;
  hasContext: boolean;
}

export function InContextView({ vars, errors, scopeKind, hasContext }: InContextViewProps) {
  const { token } = theme.useToken();
  const t = useT();
  const noun = t(
    scopeKind === 'request'
      ? 'workbench.variables.panel.noun.request'
      : scopeKind === 'template'
        ? 'workbench.variables.panel.noun.template'
        : 'workbench.variables.panel.noun.rule',
  );
  if (!hasContext) {
    return (
      <Text type="secondary" style={{ fontSize: 11 }}>
        {t('workbench.variables.panel.openHint')}
      </Text>
    );
  }
  if (vars.length === 0) {
    return (
      <Text type="secondary" style={{ fontSize: 11 }}>
        {t('workbench.variables.panel.noneReferenced', { noun })}
      </Text>
    );
  }
  const resolvedCount = vars.filter((v) => v.resolved).length;
  // In a request a step's capture waits for a run too; in a rule or a template no workflow runs it.
  const waits = scopeKind === 'request' ? waitsForRun : hasNoValueYet;
  const waiting = new Set(errors.filter(waits).map((error) => error.reference));
  const noValueCount = waiting.size;
  const missCount = vars.length - resolvedCount - noValueCount;
  return (
    <>
      <VariableTable variables={vars} showScopeGlyph emptyMode="unresolved" waiting={waiting} />
      <div style={{ marginTop: 10, fontSize: 11 }}>
        {resolvedCount === vars.length ? (
          <Text style={{ color: token.colorSuccess, fontSize: 11 }}>
            ✓ {t('workbench.variables.panel.allResolved', { count: vars.length })}
          </Text>
        ) : (
          <>
            {missCount > 0 && (
              <Text style={{ color: token.colorError, fontSize: 11, display: 'block' }}>
                ⚠ {t('workbench.variables.panel.unresolvedCount', { count: missCount })}
              </Text>
            )}
            {noValueCount > 0 && (
              <Text
                data-testid="oh-variables-no-value-count"
                className="oh-ref-no-value-word"
                style={{ fontSize: 11, display: 'block' }}
              >
                ⚠ {t('workbench.variables.panel.noValueCount', { count: noValueCount })}
              </Text>
            )}
          </>
        )}
      </div>

      {errors.length > 0 ? <ResolutionErrorList errors={errors} waits={waits} /> : null}
    </>
  );
}
