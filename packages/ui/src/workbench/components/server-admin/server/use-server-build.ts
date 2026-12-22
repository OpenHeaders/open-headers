/**
 * The build the answering host runs and the release notes it embeds
 * (`oh.daemon.changelog.get`): every host answers its own running
 * version; the notes are the server build's own `changelog/daemon`
 * entry, embedded at build, so the page never dials the feed. Null until
 * the host answered. A host that embeds no entry answers no notes, and a
 * call that failed reads as a build that said neither.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { useEffect, useState } from 'react';

export interface ServerBuild {
  readonly version: string | null;
  readonly notes: string | null;
}

const UNANSWERED: ServerBuild = { version: null, notes: null };

export function useServerBuild(): ServerBuild | null {
  const [build, setBuild] = useState<ServerBuild | null>(null);

  useEffect(() => {
    let cancelled = false;
    void hostBridge
      .call('oh.daemon.changelog.get')
      .then((resp) => {
        if (!cancelled) setBuild({ version: resp.version, notes: resp.notes });
      })
      .catch(() => {
        if (!cancelled) setBuild(UNANSWERED);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return build;
}
