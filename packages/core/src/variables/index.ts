export type { DynamicGenerator, DynamicRuntime } from './dynamic';
export { DYNAMIC_GENERATORS, defaultDynamicRuntime, resolveDynamicValue } from './dynamic';
export type {
  ParseResult,
  ScopeNamespace,
  StepRefParts,
  VariableNamespace,
  VariableReference,
} from './namespaces';
export {
  CALL_NAMESPACE,
  describeNamespace,
  isVariableNamespace,
  MOCK_NAMESPACE,
  parseReference,
  parseStepRefName,
  SCOPE_NAMESPACES,
} from './namespaces';
export { collectTemplateStringsDeep, collectTemplateVariableNames } from './referenced-names';
export type {
  DeferredVaultMode,
  LiveRegistry,
  MockContext,
  MockRegistry,
  MockStanding,
  ResolutionEnvSnapshot,
  ResolutionError,
  ResolutionErrorParams,
  ResolutionErrorReason,
  ResolvedLiveValue,
  ScopedLookupFn,
  ScopedResolution,
  SecretManagerFailures,
  SecretManagerRegistry,
  SecretManagerResolveBatch,
  SecretManagerScope,
  SecretManagerScopeInstaller,
  StepCaptureContext,
  TemplateVariable,
  TotpRegistry,
  UnresolvedReferences,
} from './resolver';
export {
  buildPostResolveError,
  collectUnresolvedReferences,
  createSecretManagerScope,
  EMPTY_LIVE_REGISTRY,
  EMPTY_SECRET_MANAGER_FAILURES,
  EMPTY_SECRET_MANAGER_REGISTRY,
  EMPTY_TOTP_REGISTRY,
  refusesSend,
  resolveTemplate,
  resolveVariable,
  tookSensitiveValue,
  VariableResolver,
  waitsForValue,
} from './resolver';
export type { RuleResolution } from './rule-resolver';
export { resolveRule, resolveRuleConditions, resolveRules, resolveRuleWithDiagnostics } from './rule-resolver';
export { collectRuleTemplateStrings } from './rule-templates';
export {
  collectSentTemplateStrings,
  referencesSecretManager,
  secretManagerNamesOf,
  secretManagerReferences,
} from './secret-references';
export type {
  CollectionEntry,
  EnvironmentEntry,
  SuggestionContext,
  SuggestionPreview,
  SuggestionRegistries,
  SuggestionScope,
  VariableEntry,
  VariableSuggestion,
  VaultSecretEntry,
} from './suggest';
export { buildSuggestions, filterSuggestions, leavesCaretInside, typedCallMemberSuggestion } from './suggest';
