/**
 * What the page refused at a send, as one line of its own: the mark the row
 * of a failed request carries, then the sentence.
 */

import ResourceIcon from './traffic/ResourceIcon';

interface RefusedSendLineProps {
  sentence: string;
  /** Under a sentence that leads: said in the muted tone. */
  muted?: boolean;
}

export function RefusedSendLine({ sentence, muted = false }: RefusedSendLineProps) {
  return (
    <div
      className={muted ? 'dt-again-refused dt-col-muted' : 'dt-again-refused'}
      role="alert"
      data-testid="send-again-refused"
    >
      <ResourceIcon type="fetch" failed />
      <span data-testid="send-again-cannot">{sentence}</span>
    </div>
  );
}
