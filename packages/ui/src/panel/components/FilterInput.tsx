import { useMemo, useRef } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { InfoTrigger } from '@openheaders/ui/shared/info-popover';
import type { TextMatchConfig } from '../data/text-match';
import { getFilterInputInfo } from './filter-input-info';
import { useFilterSyntaxDocs } from './filter-syntax-docs';
import { TOGGLE_GLYPHS } from './filter-toggle-glyphs';

/**
 * The one filter input every panel surface renders — text field with
 * the three standard match toggles (Aa / ab / .*) and a clear (×)
 * button that appears once there is text. Generic over the config so
 * surfaces with wider configs (the network `FilterConfig`) can pass
 * their state object straight through.
 *
 * The inner buttons are glyphs: each says its name in the surface's
 * quick tooltip (`data-hover-name`), never the browser's slow hover
 * text. The `(i)` that closes them opens the app's info card on what
 * the toggles change, with a link to the host's Filter Syntax page
 * where it has one.
 */

interface FilterInputProps<C extends TextMatchConfig> {
  value: string;
  onChange: (value: string) => void;
  config: C;
  onConfigChange: (config: C) => void;
  hasError: boolean;
  placeholder?: string;
  ariaLabel?: string;
  /** One more line for the `(i)` card — what this surface's filter
   *  takes beyond plain text. */
  syntaxNote?: string;
  /** Optional additional keydown handler — runs after the Alt+C/W/R bindings. */
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
}

export function FilterInput<C extends TextMatchConfig>({
  value,
  onChange,
  config,
  onConfigChange,
  hasError,
  placeholder,
  ariaLabel,
  syntaxNote,
  onKeyDown,
}: FilterInputProps<C>) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const openSyntaxDocs = useFilterSyntaxDocs();
  const info = useMemo(
    () => getFilterInputInfo(t, { note: syntaxNote, onMore: openSyntaxDocs }),
    [t, syntaxNote, openSyntaxDocs],
  );

  const toggle = (key: keyof TextMatchConfig) => {
    onConfigChange({ ...config, [key]: !config[key] });
  };

  const clear = () => {
    onChange('');
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.altKey && e.key === 'c') {
      e.preventDefault();
      toggle('matchCase');
      return;
    }
    if (e.altKey && e.key === 'w') {
      e.preventDefault();
      toggle('wholeWord');
      return;
    }
    if (e.altKey && e.key === 'r') {
      e.preventDefault();
      toggle('regexMode');
      return;
    }
    onKeyDown?.(e);
  };

  return (
    <div className={`dt-filter-input-wrap${value ? ' dt-filter-input-wrap--clearable' : ''}`}>
      <input
        ref={inputRef}
        type="text"
        className={`dt-filter-input ${hasError ? 'dt-filter-input--error' : ''}`}
        placeholder={placeholder ?? t('panel.filter.placeholder')}
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
      />
      <div className="dt-filter-input-toggles">
        {value && (
          <button
            type="button"
            className="dt-filter-clear"
            onClick={clear}
            data-hover-name={t('panel.filter.clear')}
            aria-label={t('panel.filter.clearAria')}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <circle cx="6" cy="6" r="5.2" fill="currentColor" />
              <path d="M4 4l4 4M8 4l-4 4" stroke="var(--dt-input-bg)" strokeWidth="1.3" strokeLinecap="round" />
            </svg>
          </button>
        )}
        <button
          type="button"
          className="dt-filter-toggle"
          data-active={config.matchCase}
          aria-pressed={config.matchCase}
          onClick={() => toggle('matchCase')}
          data-hover-name={t('panel.filter.matchCase')}
          aria-label={t('panel.filter.matchCase')}
        >
          {TOGGLE_GLYPHS.matchCase}
        </button>
        <button
          type="button"
          className="dt-filter-toggle"
          data-active={config.wholeWord}
          aria-pressed={config.wholeWord}
          onClick={() => toggle('wholeWord')}
          data-hover-name={t('panel.filter.wholeWord')}
          aria-label={t('panel.filter.wholeWord')}
        >
          {TOGGLE_GLYPHS.wholeWord}
        </button>
        <button
          type="button"
          className="dt-filter-toggle"
          data-active={config.regexMode}
          aria-pressed={config.regexMode}
          onClick={() => toggle('regexMode')}
          data-hover-name={t('panel.filter.regex')}
          aria-label={t('panel.filter.regex')}
        >
          {TOGGLE_GLYPHS.regexMode}
        </button>
        <InfoTrigger content={info} className="dt-filter-info" ariaLabel={t('panel.filter.info.aria')} />
      </div>
    </div>
  );
}
