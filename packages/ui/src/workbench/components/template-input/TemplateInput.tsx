/**
 * TemplateInput — contentEditable-backed field with inline `{{ref}}`
 * highlighting + suggestion popover.
 *
 * The editable element itself renders the styled spans (no mirror
 * overlay, no transparent-text hack). That collapses the textarea /
 * mirror two-layer design into a single source of truth and removes
 * the computed-style-sync machinery that was needed to keep the
 * layers aligned — whatever padding / font / letter-spacing the
 * caller sets applies to the only element that exists.
 *
 * Value lifecycle:
 *   - External `value` prop → `innerHTML = highlightText(value)`
 *     when `textContent` differs, preserving caret via a char-offset
 *     save/restore.
 *   - User input → read `textContent`, fire `onChange`, re-highlight
 *     with the same save/restore.
 *   - While the caret sits inside a `{{...}}` range, that span uses
 *     the neutral `editing` class so classification doesn't flicker
 *     red/blue on every keystroke; it snaps back to resolved /
 *     unresolved once the caret leaves.
 *   - With `pathParams` (the HTTP URL bar), each `:name` segment is a
 *     token of the same colours, read off its row LIVE as the name
 *     is typed (no closing delimiter, so no neutral state).
 */

import { CloseCircleFilled, EditOutlined, EyeInvisibleOutlined, EyeOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { parsePathParamSpans } from '@openheaders/core/utils';
import { useUiTheme } from '@openheaders/ui/context/ui-theme';
import { theme, Tooltip } from 'antd';
import type React from 'react';
import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
// Co-located styles travel with the component — anyone who imports
// TemplateInput automatically gets `{{ref}}` highlighting + suggestion
// popover chrome without per-app CSS plumbing.
import './template-input.css';
import { useSettingValue } from '../../settings/hooks';
import { getCaretOffset, setCaretOffset } from './caret';
import { useEditorSizes } from '../editor-sizes';
import { createActionLabel } from './create-target';
import { buildEditableStyle, splitLayoutSurfaceStyle } from './editable-style';
import { type RefState, renderHighlightedHtml, TEMPLATE_REGEX, worstRefState } from './highlight';
import { useAutoSuggestionContext } from './SuggestionContextProvider';
import SuggestionPopover from './SuggestionPopover';
import type { TemplateInputProps } from './types';
import { useSessionLocked } from '../shared/SessionLock';
import { useGripResize } from './use-grip-resize';
import { useRefClassifier } from './use-ref-classifier';
import { useSelectionContextMenu } from './use-selection-context-menu';
import { useTemplateSuggestions } from './use-template-suggestions';

const TemplateInput = forwardRef<HTMLDivElement, TemplateInputProps>(
  (
    {
      value,
      onChange,
      suggestionContext,
      multiline = false,
      expandOnFocus = false,
      wrap = false,
      expanded,
      maxRows = 5,
      resizable = false,
      onResizeX,
      allowClear = false,
      placeholder = '',
      size: sizeProp,
      variant = 'outlined',
      disableSuggestions = false,
      style,
      className,
      onPressEnter,
      onPasteIntercept,
      onFocus,
      onBlur,
      autoFocus,
      id,
      'aria-label': ariaLabel,
      'data-testid': dataTestId,
      status,
      secret = false,
      onSecretToggle,
      onValueEdit,
      editTooltip,
      flagUnresolved = false,
      pathParams,
      disabled: disabledProp = false,
    },
    ref,
  ) => {
    const sessionLocked = useSessionLocked();
    const disabled = disabledProp || sessionLocked;
    // A field that names no size takes the one of the editor around it.
    const sizes = useEditorSizes();
    const size = sizeProp ?? sizes.field;
    const editableRef = useRef<HTMLDivElement | null>(null);
    const mergedRef = useCallback(
      (instance: HTMLDivElement | null) => {
        editableRef.current = instance;
        if (typeof ref === 'function') ref(instance);
        else if (ref) (ref as React.MutableRefObject<HTMLDivElement | null>).current = instance;
      },
      [ref],
    );

    const t = useT();
    const { unresolvedTone } = useUiTheme();
    const autoContext = useAutoSuggestionContext();
    const effectiveContext = suggestionContext ?? autoContext;
    const autocompleteEnabled = useSettingValue('rulesEngine.variableAutocomplete');
    const effectiveDisable = disableSuggestions || !autocompleteEnabled;
    const { token } = theme.useToken();

    const [isFocused, setIsFocused] = useState(false);

    // The shared `{{ref}}` reading — the Monaco buffers paint from the
    // same classifier, so a field and a body never disagree on a ref.
    const classify = useRefClassifier(
      effectiveContext.collectionId,
      effectiveContext.mockAnswer,
      effectiveContext.request,
    );

    // The URL bar's `:name` reading off its Path Parameters rows: a
    // row with a value whose templates resolve is resolved; no row, a
    // blank value or a missing reference inside it is unresolved — the
    // segment goes out as written either way, which is what red says.
    // A value whose references only lack a value yet reads as they do.
    const classifyPathParam = useMemo(() => {
      if (!pathParams) return undefined;
      return (name: string): RefState => {
        const row = pathParams.rows.find((p) => p.key === name);
        if (!row || row.value.trim() === '') return 'unresolved';
        const references = row.value.matchAll(new RegExp(TEMPLATE_REGEX.source, TEMPLATE_REGEX.flags));
        return worstRefState(Array.from(references, (m) => classify(m[1])));
      };
    }, [pathParams, classify]);

    // Whether the value holds an UNRESOLVED ref — a `{{ref}}` that fails
    // to resolve or, on the URL bar, a `:name` token with no value —
    // drives the optional right-end dot. Reuses the highlighter's two
    // classifiers so the dot stays in lockstep with the red highlight;
    // only walked when opted in.
    const hasUnresolvedRef = useMemo(() => {
      if (!flagUnresolved || !value) return false;
      for (const m of value.matchAll(new RegExp(TEMPLATE_REGEX.source, TEMPLATE_REGEX.flags))) {
        if (classify(m[1]) === 'unresolved') return true;
      }
      if (classifyPathParam) {
        for (const span of parsePathParamSpans(value)) {
          if (classifyPathParam(span.name) === 'unresolved') return true;
        }
      }
      return false;
    }, [flagUnresolved, value, classify, classifyPathParam]);

    const {
      isOpen,
      suggestions,
      activeIndex,
      setActiveIndex,
      measureDouble,
      popoverCoords,
      createTarget,
      insertReference,
      triggerCreate,
      closeSuggestions,
      handleInput,
      handleKeyDown,
      handleKeyUpOrMouseUp,
      handlePaste,
      handleEditableMouseOver,
      handleEditableMouseOut,
      recordExternal,
    } = useTemplateSuggestions({
      editableRef,
      value,
      onChange,
      onPressEnter,
      multiline,
      effectiveContext,
      effectiveDisable,
      classify,
      classifyPathParam,
      pathParams,
    });

    // Give the caller first claim on a paste — a consumed paste (e.g.
    // the URL bar routing a curl command into the import flow) never
    // reaches the field.
    const handlePasteWithIntercept = useCallback(
      (e: React.ClipboardEvent<HTMLDivElement>) => {
        if (onPasteIntercept?.(e.clipboardData.getData('text/plain'))) {
          e.preventDefault();
          return;
        }
        handlePaste(e);
      },
      [onPasteIntercept, handlePaste],
    );

    // Sync external `value` prop → innerHTML. Only writes when the
    // current text content differs from `value` (prevents every
    // external re-render from clobbering the caret).
    useEffect(() => {
      const root = editableRef.current;
      if (!root) return;
      const next = value ?? '';
      const current = root.textContent ?? '';
      // A genuinely external swap (form reset, another surface's commit —
      // NOT the round-trip of our own onChange) becomes an undo boundary.
      if (current !== next) recordExternal(next);
      const focused = document.activeElement === root;
      const caretWas = focused ? getCaretOffset(root) : null;
      const html = renderHighlightedHtml(next, caretWas, classify, classifyPathParam);
      if (root.innerHTML !== html) {
        root.innerHTML = html;
        if (focused && caretWas !== null && current === next) {
          // Re-highlight only — restore previous caret position.
          setCaretOffset(root, caretWas);
        } else if (focused) {
          // External value change — anchor caret at end.
          setCaretOffset(root, next.length);
        }
      }
    }, [value, classify, classifyPathParam, recordExternal]);

    // `autoFocus` equivalent — contentEditable doesn't honor the HTML
    // attribute, so we focus imperatively after mount.
    useEffect(() => {
      if (!autoFocus) return;
      editableRef.current?.focus();
    }, [autoFocus]);

    const handleFocus = useCallback(
      (e: React.FocusEvent<HTMLDivElement>) => {
        setIsFocused(true);
        // Re-render so the ref the caret lands in renders neutral.
        handleKeyUpOrMouseUp();
        onFocus?.(e);
      },
      [onFocus, handleKeyUpOrMouseUp],
    );

    const handleBlur = useCallback(
      (e: React.FocusEvent<HTMLDivElement>) => {
        setIsFocused(false);
        closeSuggestions();
        // Re-classify refs now that the caret isn't tracked.
        const root = editableRef.current;
        if (root) {
          const text = root.textContent ?? '';
          const html = renderHighlightedHtml(text, null, classify, classifyPathParam);
          if (root.innerHTML !== html) root.innerHTML = html;
        }
        onBlur?.(e);
      },
      [onBlur, classify, classifyPathParam, closeSuggestions],
    );

    const [layoutStyle, surfaceStyle] = useMemo(() => splitLayoutSurfaceStyle(style), [style]);

    // Wrapped, growable surface: always for `multiline`, or for an
    // `expandOnFocus` field while it's active. "Active" is the controlled
    // `expanded` prop when supplied (so a row can expand all its cells
    // together), else the field's own focus. Collapsed-ellipsis is the
    // inactive state of an `expandOnFocus` field.
    const expandActive = expanded ?? isFocused;
    const displayExpanded = multiline || wrap || (expandOnFocus && expandActive);
    const displayCollapsed = expandOnFocus && !wrap && !expandActive;

    const { manualHeight, handleGripPointerDown, handleGripPointerMove, handleGripPointerUp, handleGripDoubleClick } =
      useGripResize(editableRef, onResizeX);

    // Right-click on a selection → custom menu (Set as variable,
    // clipboard trio, Encode/Decode). A collapsed caret falls through
    // to the browser's native menu.
    const { handleContextMenu, contextMenuLayer } = useSelectionContextMenu({
      editableRef,
      value: value ?? '',
      onChange,
      collectionId: effectiveContext.collectionId,
    });

    // AntD-parity clear affordance: clears both the DOM (covers
    // uncontrolled use) and the controlled value, keeping focus in the
    // field so the user can type the replacement straight away.
    // Suppressed whenever the rail holds other actions (eye / edit) —
    // a destructive ✕ sitting beside frequently-clicked icons invites
    // accidental clears.
    const showClear = allowClear && (value ?? '').length > 0 && !onSecretToggle && !onValueEdit;
    const handleClear = useCallback(() => {
      const root = editableRef.current;
      if (root) {
        root.innerHTML = '';
        root.focus();
      }
      onChange?.('');
    }, [onChange]);

    const editableStyle = buildEditableStyle({
      size,
      sizes,
      variant,
      status,
      isFocused,
      token,
      iconCount: (showClear ? 1 : 0) + (onSecretToggle ? 1 : 0) + (onValueEdit ? 1 : 0),
      displayExpanded,
      displayCollapsed,
      resizable,
      manualHeight,
      maxRows,
      secret,
      disabled,
      surfaceStyle,
    });

    // In-field icon column geometry — shared by the ✕ and the eye so
    // they stack right-to-left beside the grip/scrollbar column.
    // Expanded: sit immediately left of the 6px scrollbar column (the
    // grip below never collides — the scrollbar track stops above it).
    // Single line: hug the right edge — unless the field is resizable,
    // where the grip owns the corner's 8px column even collapsed, so
    // the icons keep the expanded inset. When flagged, the wrapper's
    // 14px dot gutter insets the editable — and its scrollbar — by that
    // much, so the offset shifts by the FULL gutter width to stay clear
    // of the bar, not just the dot.
    const iconInset = (displayExpanded || resizable ? 10 : 6) + (hasUnresolvedRef ? 14 : 0);
    // Expanded: pin to the first line's center (size-dependent — small
    // fields have no vertical padding). Single line: center in the field.
    const iconTopStyle: React.CSSProperties = displayExpanded
      ? { top: size === 'small' ? 4 : 9 }
      : { top: '50%', transform: 'translateY(-50%)' };

    return (
      <span
        className={`oh-template-input-wrapper${hasUnresolvedRef ? ' oh-template-input-wrapper--flagged' : ''}${className ? ` ${className}` : ''}`}
        style={layoutStyle}
      >
        <div
          ref={mergedRef}
          className={[
            'oh-template-input-editable',
            displayExpanded ? 'oh-template-input-editable--expanded' : '',
            secret ? 'oh-template-input-secret' : '',
            disabled ? 'oh-template-input-editable--disabled' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          contentEditable={!disabled}
          suppressContentEditableWarning
          role="combobox"
          tabIndex={disabled ? -1 : 0}
          aria-disabled={disabled || undefined}
          aria-expanded={isOpen}
          aria-autocomplete="list"
          aria-label={ariaLabel}
          spellCheck={false}
          id={id}
          data-testid={dataTestId}
          data-placeholder={placeholder}
          style={editableStyle}
          onInput={handleInput}
          onKeyDown={handleKeyDown}
          onKeyUp={handleKeyUpOrMouseUp}
          onMouseUp={handleKeyUpOrMouseUp}
          onPaste={handlePasteWithIntercept}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onMouseOver={handleEditableMouseOver}
          onMouseOut={handleEditableMouseOut}
          onContextMenu={handleContextMenu}
        />
        {contextMenuLayer}
        {resizable && (
          <div
            className={`oh-template-input-resize-grip${onResizeX ? ' oh-template-input-resize-grip--2d' : ''}`}
            onPointerDown={handleGripPointerDown}
            onPointerMove={handleGripPointerMove}
            onPointerUp={handleGripPointerUp}
            onDoubleClick={handleGripDoubleClick}
            aria-hidden="true"
          />
        )}
        {!disabled && (showClear || onSecretToggle || onValueEdit) && (
          <span
            className="oh-template-input-actions"
            style={{ right: iconInset, ...iconTopStyle }}
            // preventDefault keeps the editable focused through any rail
            // click — an expandOnFocus surface must not collapse because
            // the user toggled the mask or cleared the value.
            onMouseDown={(e) => e.preventDefault()}
          >
            {onValueEdit && (
              <Tooltip title={editTooltip}>
                <EditOutlined
                  className="oh-template-input-action"
                  aria-label={editTooltip ?? t('shared.templateInput.editValue')}
                  onClick={onValueEdit}
                />
              </Tooltip>
            )}
            {onSecretToggle &&
              (secret ? (
                <EyeOutlined
                  className="oh-template-input-action"
                  aria-label={t('shared.templateInput.showValue')}
                  onClick={onSecretToggle}
                />
              ) : (
                <EyeInvisibleOutlined
                  className="oh-template-input-action"
                  aria-label={t('shared.templateInput.hideValue')}
                  onClick={onSecretToggle}
                />
              ))}
            {showClear && (
              <CloseCircleFilled
                className="oh-template-input-action"
                aria-label={t('shared.templateInput.clearValue')}
                onClick={handleClear}
              />
            )}
          </span>
        )}
        {isOpen &&
          popoverCoords &&
          // A lone `{` only opens the popover once it has a match —
          // `{{` (clear template intent) always opens, even to show
          // "No matches" — so a literal brace in a value doesn't flash
          // an empty list.
          (suggestions.length > 0 || measureDouble) &&
          createPortal(
            <div
              className="oh-template-popover-anchor"
              style={{ top: popoverCoords.top, bottom: popoverCoords.bottom, left: popoverCoords.left }}
            >
              <SuggestionPopover
                suggestions={suggestions}
                activeIndex={activeIndex}
                maxListHeight={popoverCoords.maxListHeight}
                onActiveIndexChange={setActiveIndex}
                onSelect={insertReference}
                createAction={
                  createTarget ? { label: createActionLabel(createTarget, t), onSelect: triggerCreate } : undefined
                }
              />
            </div>,
            document.body,
          )}
        {hasUnresolvedRef && (
          <span
            className="oh-template-input-unresolved-dot"
            aria-hidden="true"
            title={t('shared.templateInput.unresolvedDot')}
            style={{ background: unresolvedTone }}
          />
        )}
      </span>
    );
  },
);

TemplateInput.displayName = 'TemplateInput';

export default TemplateInput;
