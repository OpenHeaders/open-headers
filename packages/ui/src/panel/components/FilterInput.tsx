import { useRef } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { TextMatchConfig } from '../data/text-match';

/**
 * The one filter input every panel surface renders — text field with
 * the three standard match toggles (Aa / ab / .*) and a clear (×)
 * button that appears once there is text. Generic over the config so
 * surfaces with wider configs (the network `FilterConfig`) can pass
 * their state object straight through.
 *
 * The inner buttons are glyphs: each says its name in the surface's
 * quick tooltip (`data-hover-name`), never the browser's slow hover
 * text.
 */
/** The three standard match-toggle glyphs — letterform icons, not
 *  prose; the Filter Syntax docs' mock input renders the same set. */
export const TOGGLE_GLYPHS = { matchCase: 'Aa', wholeWord: 'ab', regexMode: '.*' } as const;

interface FilterInputProps<C extends TextMatchConfig> {
  value: string;
  onChange: (value: string) => void;
  config: C;
  onConfigChange: (config: C) => void;
  hasError: boolean;
  placeholder?: string;
  ariaLabel?: string;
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
  onKeyDown,
}: FilterInputProps<C>) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);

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
      </div>
    </div>
  );
}
