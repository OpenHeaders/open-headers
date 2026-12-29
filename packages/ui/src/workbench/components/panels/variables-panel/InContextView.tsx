/**
 * "In Rule / Request / Template" view — the variables the focused entity
 * actually references, each resolved against every scope. Rendered as the
 * same Variable | Value table the "All scopes" view uses, with a leading
 * scope-glyph column so each row shows which scope it resolved from, plus
 * a resolved/unresolved summary and the structured resolution-error list.
 * A live variable that holds no value yet is counted on a line of its
 * own, in the tone its reference wears.
 */

import { hasNoValueYet, type ResolutionError } from '@openheaders/core/variables';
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
  const noValueCount = errors.filter(hasNoValueYet).length;
  const missCount = vars.length - resolvedCount - noValueCount;
  return (
    <>
      <VariableTable variables={vars} showScopeGlyph emptyMode="unresolved" />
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

      {errors.length > 0 ? <ResolutionErrorList errors={errors} /> : null}
    </>
  );
}
