/**
 * useSpecMadeHere — the two ways a request's Spec tab comes by a spec
 * where no server can be asked for one: a file of the request's format
 * imported as a spec, and a spec made from a starter text — a press
 * lists the versions that feed the request's kind, as the Specs
 * section's create menu draws them (`spec-starter-menu`), and a row
 * makes that version's starter. Each is linked to the request; a made
 * one's tab is opened, its starter being the first thing to read.
 *
 * The hook hands back the column's rows for both (`DefinitionColumn`)
 * and the hidden picker the import opens. Both rows are there only where
 * the person may make a spec, asked again at the write. A file that does
 * not say it is of the format is refused with the reason, nothing made.
 */

import { DownOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useSpecs } from '@openheaders/ui/shared/hooks/readers/useSpecs';
import { uniqueName } from '@openheaders/ui/shared/naming';
import { applySpecCreate } from '@openheaders/ui/shared/sync/spec-write-client';
import { App, Button, Dropdown } from 'antd';
import type React from 'react';
import { useCallback, useRef } from 'react';
import { postSpecOpen } from '../../data/spec-open';
import {
  createImportedSpecSeed,
  createStarterSpecSeed,
  importedDocumentFormat,
  type SpecStarter,
} from '../specs/spec-scaffold';
import { kindStarterMenuItems } from '../specs/spec-starter-menu';

/** The request kinds whose Spec tab makes a spec: those with no server to ask for one. */
export type SpecMadeHereKind = 'http' | 'websocket' | 'mqtt';

const FORMATS = {
  http: { family: 'openapi', name: 'OpenAPI' },
  websocket: { family: 'asyncapi', name: 'AsyncAPI' },
  mqtt: { family: 'asyncapi', name: 'AsyncAPI' },
} as const satisfies Record<SpecMadeHereKind, { family: 'openapi' | 'asyncapi'; name: string }>;

interface UseSpecMadeHereInput {
  workspaceId: string | null;
  /** Whether the person may make a spec. */
  mayCreateSpec: boolean;
  kind: SpecMadeHereKind;
  /** Links the spec just made to the request. */
  onLinked: (specUid: string) => void;
  testid: string;
}

export interface SpecMadeHere {
  /** The column's import link and second way; empty where the person may not make a spec. */
  rows: { importLabel?: string; onImport?: () => void; second?: React.ReactNode };
  /** The hidden file picker the import opens; null where there is no import. */
  picker: React.ReactNode;
}

export function useSpecMadeHere({
  workspaceId,
  mayCreateSpec,
  kind,
  onLinked,
  testid,
}: UseSpecMadeHereInput): SpecMadeHere {
  const t = useT();
  const { message: toast } = App.useApp();
  const specs = useSpecs(workspaceId);
  const { family, name: format } = FORMATS[kind];
  const inputRef = useRef<HTMLInputElement>(null);

  const importPicked = useCallback(
    async (file: File) => {
      if (!workspaceId || !mayCreateSpec) return;
      const text = await file.text().catch((err: Error) => err);
      if (text instanceof Error) {
        toast.error(t('workbench.editors.request.definition.importReadFailed', { message: text.message }));
        return;
      }
      const specFormat = importedDocumentFormat(text, family);
      if (specFormat === null) {
        toast.error(t('workbench.editors.request.definition.importNotFormat', { format }));
        return;
      }
      const name = file.name.replace(/\.(ya?ml|json)$/i, '') || file.name;
      const result = await applySpecCreate(
        { spec: createImportedSpecSeed(name, text, specFormat) },
        { workspaceId, surfaceId: 'workbench' },
      );
      if (!result.ok) {
        toast.error(t('workbench.editors.request.definition.importFailed'));
        return;
      }
      onLinked(result.spec.uid);
    },
    [workspaceId, mayCreateSpec, family, format, onLinked, toast, t],
  );

  const create = useCallback(
    async (starter: SpecStarter) => {
      if (!workspaceId || !mayCreateSpec) return;
      const name = uniqueName(t('shared.defaults.newSpec'), new Set(specs.map((spec) => spec.name)));
      const result = await applySpecCreate(
        { spec: createStarterSpecSeed(name, starter) },
        { workspaceId, surfaceId: 'workbench' },
      );
      if (!result.ok) {
        toast.error(t('workbench.sidebar.toast.createSpecFailed'));
        return;
      }
      onLinked(result.spec.uid);
      postSpecOpen(result.spec.uid, result.spec.name);
    },
    [workspaceId, mayCreateSpec, specs, onLinked, toast, t],
  );

  if (!mayCreateSpec) return { rows: {}, picker: null };
  return {
    rows: {
      importLabel: t('workbench.editors.request.definition.importFile', { format }),
      onImport: () => inputRef.current?.click(),
      second: (
        <Dropdown
          trigger={['click']}
          menu={{ items: kindStarterMenuItems(kind, (starter) => void create(starter), t) }}
        >
          <Button type="link" size="small" style={{ padding: 0, height: 'auto' }} data-testid={`${testid}-create`}>
            {t('workbench.editors.request.definition.createSpec', { format })}
            <DownOutlined style={{ fontSize: 10 }} />
          </Button>
        </Dropdown>
      ),
    },
    picker: (
      <input
        ref={inputRef}
        type="file"
        accept=".yaml,.yml,.json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = '';
          if (file) void importPicked(file);
        }}
        data-testid={`${testid}-import-input`}
      />
    ),
  };
}
