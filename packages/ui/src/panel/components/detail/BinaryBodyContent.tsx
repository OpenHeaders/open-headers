import { useMemo } from 'react';
import { cutAnywhere, cutAtLines } from '../../data/byte-rows';
import HexViewer from './HexViewer';
import type { ViewMode } from './ResponseViewerToolbar';
import TextRows from './TextRows';

interface BinaryBodyContentProps {
  mode: ViewMode;
  base64: string;
  /** The body's bytes; null where its Base64 does not decode. */
  bytes: Uint8Array | null;
  /** Drawn in place of the bytes where there are none. */
  undecoded: React.ReactNode;
}

/**
 * A body that is not text, read one of the three ways its toolbar offers —
 * the one drawing behind a response's or request's body and a socket
 * message. Each way is rows of one height with only those in view mounted,
 * so a press on a way is answered at once whatever the body's length.
 */
export default function BinaryBodyContent({ mode, base64, bytes, undecoded }: BinaryBodyContentProps) {
  const text = useMemo(
    () => (mode === 'utf8' && bytes !== null ? new TextDecoder('utf-8', { fatal: false }).decode(bytes) : null),
    [mode, bytes],
  );
  if (mode === 'base64') return <TextRows text={base64} cut={cutAnywhere} />;
  if (bytes === null) return undecoded;
  if (text !== null) return <TextRows text={text} cut={cutAtLines} />;
  return <HexViewer data={bytes} />;
}
