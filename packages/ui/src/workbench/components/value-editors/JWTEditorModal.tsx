/**
 * JWTEditorModal — decode-edit-reencode editor for JWT values.
 *
 * Left pane: the decoded header + payload as editable JSON (Monaco via
 * the shared CodeEditor), or the raw encoded token in Encoded mode.
 * Right pane: live re-encoded preview with per-segment coloring,
 * expiration status, and recognized-claim tags.
 *
 * Signing: with no secret entered, the original signature is carried
 * over unchanged and the modal says the edited token will fail
 * verification. Entering a secret (HMAC only — the header's own `alg`
 * picks HS256/384/512) re-signs live, so the preview IS the token Save
 * writes. The secret is plain component state: never persisted, gone
 * when the modal closes.
 */

import { CheckCircleOutlined, CloseCircleOutlined, CodeOutlined, CopyOutlined, FileTextOutlined } from '@ant-design/icons';
import type { JsonObject } from '@openheaders/core/types';
import { Alert, App, Button, Input, Modal, Segmented, Space, Tag, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useSaveKey } from '@openheaders/ui/shared/hooks/dom/useSaveKey';
import CodeEditor from '../shared/CodeEditor';
import { EditorModalFooter } from './EditorModalFooter';
import { decodeJWT, encodeJWT, formatJSON, getJWTExpiration, JWT_CLAIM_DESCRIPTIONS, type JWTExpirationInfo, signableJwtAlgorithm, signJWT, validateJSON } from '@openheaders/ui/shared/value-detection';

const { TextArea } = Input;
const { Text } = Typography;

type EditMode = 'decoded' | 'encoded';

interface JWTEditorModalProps {
  open: boolean;
  /** The bare token (no `Bearer ` prefix — the caller strips/restores it). */
  token: string;
  onSave?: (token: string) => void;
  onCancel: () => void;
  /** Viewer mode for surfaces with nothing to write back (captured
   *  bodies, stored responses): panes are read-only, re-signing is
   *  hidden, and the footer is a single Close. */
  readOnly?: boolean;
}

const JWTEditorModal: React.FC<JWTEditorModalProps> = ({
  open,
  token: initialToken,
  onSave,
  onCancel,
  readOnly = false,
}) => {
  const { token } = theme.useToken();
  const { message } = App.useApp();
  const t = useT();
  const [decodedHeader, setDecodedHeader] = useState('');
  const [decodedPayload, setDecodedPayload] = useState('');
  const [signature, setSignature] = useState('');
  const [encodedToken, setEncodedToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [headerError, setHeaderError] = useState<string | null>(null);
  const [payloadError, setPayloadError] = useState<string | null>(null);
  const [expirationInfo, setExpirationInfo] = useState<JWTExpirationInfo | null>(null);
  const [originalToken, setOriginalToken] = useState('');
  // Canonical re-encode of the original token (same header/payload
  // objects, same signature). The original's own base64 may carry
  // padding or JSON-formatting differences that our encoder
  // normalizes away — an edit-then-revert lands on THIS string, not
  // necessarily the verbatim original, so dirtiness compares against
  // both. Null when the original doesn't decode.
  const [canonicalBaseline, setCanonicalBaseline] = useState<string | null>(null);
  const [editMode, setEditMode] = useState<EditMode>('decoded');
  const [encodedInput, setEncodedInput] = useState('');
  const [encodedInputError, setEncodedInputError] = useState<string | null>(null);
  // The signing secret is memory-only: plain state, reset on every
  // open, never written to drafts or storage.
  const [signingSecret, setSigningSecret] = useState('');
  const [signingError, setSigningError] = useState<string | null>(null);
  // The last token the signing effect produced. "Re-signed" status is
  // claimed only while this IS the current encode — between an edit and
  // the async re-sign landing, the preview briefly holds the carried
  // encode and must not be advertised as signed.
  const [signedToken, setSignedToken] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !initialToken) return;
    setOriginalToken(initialToken);
    setEncodedToken(initialToken);
    setEncodedInput(initialToken);
    setHeaderError(null);
    setPayloadError(null);
    setEncodedInputError(null);
    setSigningSecret('');
    setSigningError(null);
    setSignedToken(null);
    try {
      const decoded = decodeJWT(initialToken);
      setDecodedHeader(formatJSON(decoded.header));
      setDecodedPayload(formatJSON(decoded.payload));
      setSignature(decoded.signature);
      setCanonicalBaseline(encodeJWT(decoded.header, decoded.payload, decoded.signature));
      setExpirationInfo(getJWTExpiration(decoded.payload));
      setError(null);
      setEditMode('decoded');
    } catch (err) {
      // Undecodable value — fall back to raw token editing.
      setCanonicalBaseline(null);
      setError(err instanceof Error ? err.message : String(err));
      setEditMode('encoded');
    }
  }, [open, initialToken]);

  const applyEdit = useCallback(
    (headerObj: JsonObject, payloadObj: JsonObject) => {
      setEncodedToken(encodeJWT(headerObj, payloadObj, signature));
    },
    [signature],
  );

  // Live re-signing — whenever a secret is present in decoded mode and
  // the header names an HMAC alg, the signed token replaces the carried
  // encode `applyEdit` just produced, keeping preview === written.
  // Cancellation guards a stale sign resolving after further edits.
  useEffect(() => {
    if (editMode !== 'decoded' || !signingSecret) return;
    let headerObj: JsonObject;
    let payloadObj: JsonObject;
    try {
      headerObj = validateJSON(decodedHeader);
      payloadObj = validateJSON(decodedPayload);
    } catch {
      // Broken JSON is already flagged under the editors; the last good
      // encode stands, exactly as on the carried path.
      return;
    }
    if (!signableJwtAlgorithm(headerObj)) {
      setSigningError(null);
      setSignedToken(null);
      return;
    }
    let cancelled = false;
    signJWT(headerObj, payloadObj, signingSecret)
      .then((signed) => {
        if (cancelled) return;
        setEncodedToken(signed);
        setSignedToken(signed);
        setSigningError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setSigningError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [editMode, decodedHeader, decodedPayload, signingSecret]);

  const handleSecretChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const next = e.target.value;
      setSigningSecret(next);
      if (next) return;
      // Secret cleared — fall back to the carried-signature encode so
      // an otherwise-untouched token reads clean again.
      setSigningError(null);
      setSignedToken(null);
      try {
        setEncodedToken(encodeJWT(validateJSON(decodedHeader), validateJSON(decodedPayload), signature));
      } catch {
        // Broken JSON keeps the last good encode, same as applyEdit.
      }
    },
    [decodedHeader, decodedPayload, signature],
  );

  const handleHeaderChange = useCallback(
    (next: string) => {
      setDecodedHeader(next);
      try {
        applyEdit(validateJSON(next), validateJSON(decodedPayload));
        setHeaderError(null);
      } catch (err) {
        setHeaderError(err instanceof Error ? err.message : String(err));
      }
    },
    [applyEdit, decodedPayload],
  );

  const handlePayloadChange = useCallback(
    (next: string) => {
      setDecodedPayload(next);
      try {
        const payloadObj = validateJSON(next);
        applyEdit(validateJSON(decodedHeader), payloadObj);
        setPayloadError(null);
        setExpirationInfo(getJWTExpiration(payloadObj));
      } catch (err) {
        setPayloadError(err instanceof Error ? err.message : String(err));
      }
    },
    [applyEdit, decodedHeader],
  );

  const handleEncodedInputChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const next = e.target.value;
      setEncodedInput(next);
      setEncodedToken(next);
      try {
        const decoded = decodeJWT(next);
        setDecodedHeader(formatJSON(decoded.header));
        setDecodedPayload(formatJSON(decoded.payload));
        setSignature(decoded.signature);
        setExpirationInfo(getJWTExpiration(decoded.payload));
        setEncodedInputError(null);
        setHeaderError(null);
        setPayloadError(null);
        setError(null);
      } catch (err) {
        setEncodedInputError(err instanceof Error ? err.message : String(err));
      }
    },
    [],
  );

  const handleModeSwitch = useCallback(
    (mode: EditMode) => {
      setEditMode(mode);
      if (mode === 'encoded') {
        setEncodedInput(encodedToken);
        setEncodedInputError(null);
      }
    },
    [encodedToken],
  );

  const displayToken = editMode === 'encoded' ? encodedInput : encodedToken;

  const copyToClipboard = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(displayToken);
      message.success(t('shared.valueEditors.jwt.copied'));
    } catch {
      message.error(t('shared.valueEditors.copyFailed'));
    }
  }, [displayToken, message]);

  const hasErrors = editMode === 'decoded' ? Boolean(headerError || payloadError) : Boolean(encodedInputError);

  // Derived dirtiness — the current encoded form differs from the
  // original (and from its canonical re-encode, so edit-then-revert
  // reads clean again). Never tracked imperatively.
  const isDirty =
    Boolean(displayToken) && displayToken !== originalToken && (!canonicalBaseline || displayToken !== canonicalBaseline);
  const isModified = isDirty || hasErrors;
  const saveDisabled = readOnly || !isDirty || hasErrors || !displayToken;

  const handleSave = useCallback(() => {
    if (saveDisabled) return;
    onSave?.(displayToken);
  }, [saveDisabled, displayToken, onSave]);

  // The Save chord saves while the modal is open — the one the Save
  // button's tooltip shows. It stands in the dialog: an element the
  // dialog draws says where.
  const dialogPlace = useRef<HTMLSpanElement>(null);
  useSaveKey(handleSave, open, () => dialogPlace.current);

  const segmentColors = [token.colorError, token.colorSuccess, token.colorPrimary];
  const previewParts = displayToken.split('.');

  const recognizedClaims = (() => {
    try {
      const payload = validateJSON(decodedPayload);
      return Object.keys(payload).filter((key) => JWT_CLAIM_DESCRIPTIONS[key]);
    } catch {
      return [];
    }
  })();

  const signingAlgorithm = (() => {
    try {
      return signableJwtAlgorithm(validateJSON(decodedHeader));
    } catch {
      return null;
    }
  })();

  // What Save will actually write, signature-wise. Null means the
  // original signature is carried (no secret, or raw encoded mode);
  // 'pending' is the moment between an edit and its async re-sign
  // landing — no alert claims anything until the encode settles.
  const signingStatus: 'signed' | 'pending' | 'unsupported' | 'error' | null =
    editMode === 'decoded' && signingSecret
      ? signingError
        ? 'error'
        : !signingAlgorithm
          ? 'unsupported'
          : signedToken === encodedToken
            ? 'signed'
            : 'pending'
      : null;

  return (
    <Modal
      title={
        <Space>
          <span ref={dialogPlace}>
            {readOnly ? t('shared.valueEditors.jwt.titleViewer') : t('shared.valueEditors.jwt.title')}
          </span>
          {isModified && <Tag color="orange">{t('shared.valueEditors.jwt.modified')}</Tag>}
        </Space>
      }
      open={open}
      onCancel={onCancel}
      width={980}
      footer={
        readOnly ? (
          <Button onClick={onCancel}>{t('shared.action.close')}</Button>
        ) : (
          <EditorModalFooter saveDisabled={saveDisabled} onSave={handleSave} onCancel={onCancel} />
        )
      }
      centered
      destroyOnHidden
    >
      {error && (
        <Alert
          type="error"
          showIcon
          title={t('shared.valueEditors.jwt.decodeErrorTitle')}
          description={error}
          style={{ marginBottom: 12 }}
        />
      )}

      <div style={{ display: 'flex', gap: 16 }}>
        {/* Left pane — editors */}
        <div style={{ flex: 11, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Segmented
            value={editMode}
            onChange={(mode) => handleModeSwitch(mode as EditMode)}
            options={[
              { label: t('shared.valueEditors.jwt.decoded'), value: 'decoded', icon: <CodeOutlined /> },
              { label: t('shared.valueEditors.jwt.encoded'), value: 'encoded', icon: <FileTextOutlined /> },
            ]}
            style={{ alignSelf: 'flex-start' }}
          />

          {editMode === 'decoded' ? (
            <>
              <div>
                <Space style={{ marginBottom: 4 }}>
                  <Text strong style={{ fontSize: 12 }}>
                    {t('shared.valueEditors.jwt.header')}
                  </Text>
                  {headerError && (
                    <Text type="danger" style={{ fontSize: 12 }}>
                      {headerError}
                    </Text>
                  )}
                </Space>
                <CodeEditor
                  value={decodedHeader}
                  onChange={handleHeaderChange}
                  language="json"
                  minHeight={92}
                  variableAutoComplete={false}
                  readOnly={readOnly}
                />
              </div>
              <div>
                <Space style={{ marginBottom: 4 }}>
                  <Text strong style={{ fontSize: 12 }}>
                    {t('shared.valueEditors.jwt.payload')}
                  </Text>
                  {payloadError && (
                    <Text type="danger" style={{ fontSize: 12 }}>
                      {payloadError}
                    </Text>
                  )}
                </Space>
                <CodeEditor
                  value={decodedPayload}
                  onChange={handlePayloadChange}
                  language="json"
                  minHeight={240}
                  variableAutoComplete={false}
                  readOnly={readOnly}
                />
                {recognizedClaims.length > 0 && (
                  // Explicit flex gap — a Tooltip-wrapped Tag loses the
                  // Tag's own end margin, so without it the tags butt
                  // up against each other.
                  <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {t('shared.valueEditors.jwt.claims')}
                    </Text>
                    {recognizedClaims.map((claim) => (
                      <Tooltip key={claim} title={JWT_CLAIM_DESCRIPTIONS[claim]}>
                        <Tag color="blue" style={{ margin: 0 }}>
                          {claim}
                        </Tag>
                      </Tooltip>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Text strong style={{ fontSize: 12 }}>
                {readOnly ? t('shared.valueEditors.jwt.rawToken') : t('shared.valueEditors.jwt.pasteOrEdit')}
              </Text>
              <TextArea
                value={encodedInput}
                onChange={handleEncodedInputChange}
                placeholder="header.payload.signature"
                autoSize={{ minRows: 10, maxRows: 16 }}
                style={{ fontFamily: 'monospace', fontSize: 12 }}
                status={encodedInputError ? 'error' : undefined}
                readOnly={readOnly}
              />
              {encodedInputError && (
                <Alert
                  type="error"
                  showIcon
                  title={t('shared.valueEditors.jwt.notDecodable')}
                  description={encodedInputError}
                />
              )}
            </div>
          )}
        </div>

        {/* Right pane — preview + status */}
        <div style={{ flex: 9, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text strong style={{ fontSize: 12 }}>
              {t('shared.valueEditors.encodedPreview')}
            </Text>
            <Button size="small" icon={<CopyOutlined />} onClick={() => void copyToClipboard()}>
              {t('shared.action.copy')}
            </Button>
          </div>
          <div
            style={{
              maxHeight: 180,
              overflowY: 'auto', overscrollBehavior: 'none',
              border: `1px solid ${token.colorBorder}`,
              borderRadius: 4,
              padding: 8,
              background: token.colorFillAlter,
              fontFamily: 'monospace',
              fontSize: 12,
              wordBreak: 'break-all',
              lineHeight: 1.5,
            }}
          >
            {previewParts.length === 3 ? (
              previewParts.map((part, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed 3-segment structure
                <span key={i}>
                  {i > 0 && <span>.</span>}
                  <span style={{ color: segmentColors[i] }}>{part}</span>
                </span>
              ))
            ) : (
              <span>{displayToken}</span>
            )}
          </div>
          <div style={{ fontSize: 12, fontFamily: 'monospace' }}>
            <Text type="secondary" style={{ fontSize: 12, marginRight: 8 }}>
              {t('shared.valueEditors.jwt.structure')}
            </Text>
            <Text style={{ color: segmentColors[0] }}>header</Text>
            <Text>.</Text>
            <Text style={{ color: segmentColors[1] }}>payload</Text>
            <Text>.</Text>
            <Text style={{ color: segmentColors[2] }}>signature</Text>
          </div>

          {editMode === 'decoded' && !readOnly && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <Space>
                <Text strong style={{ fontSize: 12 }}>
                  {t('shared.valueEditors.jwt.resignWithSecret')}
                </Text>
                {signingAlgorithm && (
                  // Single string child: multi-node children give antd's
                  // ellipsis measurer a fresh identity every render, and its
                  // per-render layout effect can self-sustain into a React
                  // max-update-depth crash when the modal mounts inside a
                  // sync layout cascade (the panel's storage documents).
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {t('shared.valueEditors.jwt.algFromHeader', { algorithm: signingAlgorithm })}
                  </Text>
                )}
              </Space>
              <Input.Password
                value={signingSecret}
                onChange={handleSecretChange}
                placeholder={t('shared.valueEditors.jwt.signingSecret')}
                autoComplete="new-password"
              />
              <Text type="secondary" style={{ fontSize: 12 }}>
                {t('shared.valueEditors.jwt.secretMemoryNote')}
              </Text>
            </div>
          )}

          {expirationInfo?.hasExpiration && (
            <Alert
              type={expirationInfo.isExpired ? 'error' : 'success'}
              showIcon
              icon={expirationInfo.isExpired ? <CloseCircleOutlined /> : <CheckCircleOutlined />}
              title={
                expirationInfo.isExpired
                  ? t('shared.valueEditors.jwt.tokenExpired')
                  : t('shared.valueEditors.jwt.tokenNotExpired')
              }
              description={t(
                expirationInfo.isExpired ? 'shared.valueEditors.jwt.expiredOn' : 'shared.valueEditors.jwt.expiresOn',
                { date: expirationInfo.expiresAt?.toLocaleString() ?? '' },
              )}
            />
          )}

          {signingStatus === 'signed' && (
            <Alert
              type="success"
              showIcon
              title={t('shared.valueEditors.jwt.resigned', { algorithm: signingAlgorithm ?? '' })}
              description={t('shared.valueEditors.jwt.resignedDescription')}
            />
          )}
          {signingStatus === 'unsupported' && (
            <Alert
              type="warning"
              showIcon
              title={t('shared.valueEditors.jwt.cannotResign')}
              description={t('shared.valueEditors.jwt.cannotResignDescription')}
            />
          )}
          {signingStatus === 'error' && (
            <Alert type="error" showIcon title={t('shared.valueEditors.jwt.signError')} description={signingError} />
          )}
          {isModified && signingStatus === null && (
            <Alert
              type="warning"
              showIcon
              title={t('shared.valueEditors.jwt.signatureInvalid')}
              description={t('shared.valueEditors.jwt.signatureInvalidDescription')}
            />
          )}
        </div>
      </div>
    </Modal>
  );
};

export default JWTEditorModal;
