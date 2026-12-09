import { useMemo, useRef } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { InfoTrigger } from '@openheaders/ui/shared/info-popover';
import { TEXT_MATCH_GLYPHS } from '@openheaders/ui/shared/search';
import type { TextMatchConfig } from '../data/text-match';
import { getFilterInputInfo } from './filter-input-info';
import { useFilterSyntaxDocs } from './filter-syntax-docs';
import { filterToggleForKey, useFilterToggleShortcuts } from './filter-toggle-shortcuts';

/**
 * The one filter input every panel surface renders — text field with
 * the three standard match toggles (case, whole word, regex) and a
 * clear (×) button that appears once there is text. Generic over the config so
 * surfaces with wider configs (the network `FilterConfig`) can pass
 * their state object straight through.
 *
 * The inner buttons are glyphs: each says its name in the surface's
 * quick tooltip (`data-hover-name`), never the browser's slow hover
 * text — a toggle's with its chord, as the platform writes it and as
 * Settings → Keymap binds it (a toggle left unbound says its name
 * alone). The `(i)` that closes them opens the app's info card on what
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
  /** Optional additional keydown handler — runs after the toggles' chords. */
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
  const shortcuts = useFilterToggleShortcuts();
  const { matchCase: caseChord, wholeWord: wordChord, regexMode: regexChord } = shortcuts;
  const info = useMemo(
    () =>
      getFilterInputInfo(t, {
        note: syntaxNote,
        onMore: openSyntaxDocs,
        shortcuts: { matchCase: caseChord, wholeWord: wordChord, regexMode: regexChord },
      }),
    [t, syntaxNote, openSyntaxDocs, caseChord, wordChord, regexChord],
  );

  const toggle = (key: keyof TextMatchConfig) => {
    onConfigChange({ ...config, [key]: !config[key] });
  };

  const clear = () => {
    onChange('');
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const asked = filterToggleForKey(e.nativeEvent);
    if (asked !== null) {
      e.preventDefault();
      toggle(asked);
      return;
    }
    onKeyDown?.(e);
  };

  // A toggle's name carries its chord; left unbound it is the name the
  // Keymap lists it under.
  const names = {
    matchCase: caseChord
      ? t('panel.filter.matchCase', { shortcut: caseChord })
      : t('workbench.settings.def.keyboard.filter.matchCase.label'),
    wholeWord: wordChord
      ? t('panel.filter.wholeWord', { shortcut: wordChord })
      : t('workbench.settings.def.keyboard.filter.wholeWord.label'),
    regexMode: regexChord
      ? t('panel.filter.regex', { shortcut: regexChord })
      : t('workbench.settings.def.keyboard.filter.regex.label'),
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
          data-hover-name={names.matchCase}
          aria-label={names.matchCase}
        >
          {TEXT_MATCH_GLYPHS.matchCase}
        </button>
        <button
          type="button"
          className="dt-filter-toggle"
          data-active={config.wholeWord}
          aria-pressed={config.wholeWord}
          onClick={() => toggle('wholeWord')}
          data-hover-name={names.wholeWord}
          aria-label={names.wholeWord}
        >
          {TEXT_MATCH_GLYPHS.wholeWord}
        </button>
        <button
          type="button"
          className="dt-filter-toggle"
          data-active={config.regexMode}
          aria-pressed={config.regexMode}
          onClick={() => toggle('regexMode')}
          data-hover-name={names.regexMode}
          aria-label={names.regexMode}
        >
          {TEXT_MATCH_GLYPHS.regexMode}
        </button>
        <InfoTrigger content={info} className="dt-filter-info" ariaLabel={t('panel.filter.info.aria')} />
      </div>
    </div>
  );
}
