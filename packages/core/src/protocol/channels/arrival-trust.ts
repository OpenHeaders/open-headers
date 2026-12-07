/**
 * Arrival-trust bridge RPCs — the changes a person makes, at this
 * device, to what it holds back of a workspace until they trust it
 * (`../../arrival-trust`): trusting a collection or a whole workspace,
 * and taking either trust back, which is holding it again.
 *
 * Answered for a host's own window alone, on a host that keeps trust; a
 * peer's frame never reaches the answerer. Every call names its
 * workspace — the one the page shows, which need not be the host's
 * active one. A change that could not be kept answers `success: false`
 * and the record stands as it was.
 */

export interface ArrivalTrustChangeAnswer {
  success: boolean;
  error?: string;
}

export interface ArrivalTrustRpc {
  'oh.arrivalTrust.trustCollection': {
    req: { workspaceId: string; uid: string };
    res: ArrivalTrustChangeAnswer;
  };
  /** Trusts the workspace as a whole; a collection held by itself stays held. */
  'oh.arrivalTrust.trustWorkspace': {
    req: { workspaceId: string };
    res: ArrivalTrustChangeAnswer;
  };
  'oh.arrivalTrust.holdCollection': {
    req: { workspaceId: string; uid: string };
    res: ArrivalTrustChangeAnswer;
  };
  'oh.arrivalTrust.holdWorkspace': {
    req: { workspaceId: string };
    res: ArrivalTrustChangeAnswer;
  };
}
