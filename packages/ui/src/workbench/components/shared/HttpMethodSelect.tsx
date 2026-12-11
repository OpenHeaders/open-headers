/**
 * HttpMethodSelect — the method picker of a request and of a mock's
 * route: the seven verbs, a longer list while searching, and any other
 * token the method rule takes, typed and kept on this device. One list
 * of customs serves every picker.
 */

import { DeleteOutlined } from '@ant-design/icons';
import type { HttpMethod } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Select } from 'antd';
import type React from 'react';
import { useMemo, useState } from 'react';
import { useEditorSizes } from '../editor-sizes';
import { METHOD_COLORS } from '../sidebar/icons';

const METHODS: readonly HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];

/** Well-known non-core verbs surfaced only while searching, so the
 *  default list stays short but PROPFIND/PURGE users find theirs. */
const EXTENDED_METHODS: readonly string[] = ['COPY', 'LINK', 'UNLINK', 'PURGE', 'LOCK', 'UNLOCK', 'PROPFIND', 'VIEW'];

// Mirrors core's HttpMethodSchema: uppercase token, fetch-forbidden verbs excluded.
const METHOD_TOKEN = /^[A-Z][A-Z0-9-]{0,31}$/;
const FORBIDDEN_METHODS = new Set(['CONNECT', 'TRACE', 'TRACK']);

const FALLBACK_METHOD: HttpMethod = 'GET';

const CUSTOM_METHODS_KEY = 'oh.customHttpMethods';

/** The device's saved customs; null where the storage does not read. */
function readCustomMethods(): string[] | null {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(CUSTOM_METHODS_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((m): m is string => typeof m === 'string') : [];
  } catch {
    return null;
  }
}

function persistCustomMethods(methods: readonly string[]): void {
  try {
    window.localStorage.setItem(CUSTOM_METHODS_KEY, JSON.stringify(methods));
  } catch {
    // Storage unavailable — customs last for this session only.
  }
}

// Colored labels so the dropdown menu reads like the tree and the
// trigger — antd renders the same node in both places. Custom methods
// fall back to the neutral secondary tint.
const methodLabel = (m: string, fontSize: number): React.ReactNode => (
  <span style={{ fontWeight: 700, color: METHOD_COLORS[m] ?? 'var(--ant-color-text)', fontSize }}>{m}</span>
);

interface MethodOption {
  value: string;
  label: React.ReactNode;
  /** User-added — renders with a remove affordance. */
  custom?: boolean;
}

interface HttpMethodSelectProps {
  value: string;
  onChange: (method: string) => void;
  'data-testid'?: string;
  'aria-label'?: string;
}

const HttpMethodSelect: React.FC<HttpMethodSelectProps> = ({ value, onChange, ...rest }) => {
  const t = useT();
  const { cellText } = useEditorSizes();
  const [customMethods, setCustomMethods] = useState<string[]>(() => readCustomMethods() ?? []);
  const [methodSearch, setMethodSearch] = useState('');

  const removeCustomMethod = (method: string): void => {
    const next = customMethods.filter((m) => m !== method);
    setCustomMethods(next);
    persistCustomMethods(next);
    // Deleting the method that's currently selected falls back to GET
    // right away — no phantom selection pointing at a removed entry.
    if (value === method) onChange(FALLBACK_METHOD);
  };

  // Default list = the seven verbs, then saved customs under their own
  // group caption (the group border doubles as a divider). Searching
  // flattens to one filtered list widened by the extended verbs; a
  // typed token that matches nothing gets a trailing "Use …" entry so
  // any custom method is one Enter away.
  const methodOptions = useMemo<(MethodOption | { label: React.ReactNode; options: MethodOption[] })[]>(() => {
    const customs = customMethods.filter((m) => !METHODS.includes(m as HttpMethod));
    // The selected method must always be an option, even after its
    // custom entry was removed from the saved list — otherwise the
    // trigger renders blank on a request persisted with that method.
    if (!METHODS.includes(value as HttpMethod) && !customs.includes(value)) {
      customs.push(value);
    }
    const toOption = (m: string): MethodOption => ({
      value: m,
      label: methodLabel(m, cellText),
      custom: customs.includes(m),
    });
    const q = methodSearch.trim().toUpperCase();
    if (!q) {
      const standard: (MethodOption | { label: React.ReactNode; options: MethodOption[] })[] = METHODS.map(toOption);
      if (customs.length > 0) {
        standard.push({ label: t('workbench.editors.request.method.customGroup'), options: customs.map(toOption) });
      }
      return standard;
    }
    const pool = [...METHODS, ...customs, ...EXTENDED_METHODS.filter((m) => !customs.includes(m))];
    const visible = pool.filter((m) => m.includes(q));
    const options: MethodOption[] = visible.map(toOption);
    if (METHOD_TOKEN.test(q) && !FORBIDDEN_METHODS.has(q) && !visible.includes(q)) {
      options.push({
        value: q,
        label: (
          <span style={{ fontSize: cellText }}>
            {t('workbench.editors.request.method.usePrefix')} <strong>{q}</strong>
          </span>
        ),
      });
    }
    return options;
  }, [methodSearch, customMethods, value, t, cellText]);

  return (
    <Select
      {...rest}
      value={value}
      onChange={(method: string) => {
        if (!METHODS.includes(method as HttpMethod) && !customMethods.includes(method)) {
          const next = [...customMethods, method];
          setCustomMethods(next);
          persistCustomMethods(next);
        }
        onChange(method);
      }}
      options={methodOptions}
      optionRender={(option) =>
        'custom' in option.data && option.data.custom ? (
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            {option.label}
            {/* biome-ignore lint/a11y/noStaticElementInteractions: inline remove affordance inside an option row */}
            <DeleteOutlined
              aria-label={t('workbench.editors.request.method.removeCustomAria', {
                method: String(option.value),
              })}
              style={{ fontSize: 11, color: 'var(--ant-color-text-tertiary)' }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                removeCustomMethod(String(option.value));
              }}
            />
          </span>
        ) : (
          option.label
        )
      }
      showSearch
      // Hide the selected label while a query is being typed — the
      // search input and the label share the same box, and the
      // colored label node otherwise stays painted under the text.
      labelRender={({ label }) => <span style={{ opacity: methodSearch ? 0 : 1 }}>{label}</span>}
      // The list only comes up empty for a query the schema would
      // reject — say why instead of a generic "No data".
      notFoundContent={(() => {
        const q = methodSearch.trim().toUpperCase();
        if (FORBIDDEN_METHODS.has(q)) {
          return (
            <span style={{ fontSize: 12 }}>
              <strong>{q}</strong> {t('workbench.editors.request.method.forbiddenSuffix')}
            </span>
          );
        }
        return <span style={{ fontSize: 12 }}>{t('workbench.editors.request.method.invalidHint')}</span>;
      })()}
      searchValue={methodSearch}
      onSearch={(next) => setMethodSearch(next.toUpperCase())}
      filterOption={false}
      onOpenChange={(open) => {
        if (!open) {
          setMethodSearch('');
          return;
        }
        // Another picker may have saved or removed a custom since this one was drawn.
        const saved = readCustomMethods();
        if (saved !== null) setCustomMethods(saved);
      }}
      size="small"
      style={{ width: 96, flexShrink: 0 }}
      popupMatchSelectWidth={false}
    />
  );
};

export default HttpMethodSelect;
