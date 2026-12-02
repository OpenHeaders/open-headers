import type { Spec, SpecFile } from '@openheaders/core/types';

/** The file a spec's editor opens on and its outline derives from; null for a spec with no file. */
export function specRootFile(spec: Spec): SpecFile | null {
  return spec.files.find((file) => file.uid === spec.rootFileUid) ?? spec.files[0] ?? null;
}
