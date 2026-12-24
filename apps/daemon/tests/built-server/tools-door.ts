/**
 * The tools' door of a host on this machine, asked over loopback as the
 * bearer of a token: a built server's, and any other host's that serves
 * the same door on a port of its own.
 */

/** The tools' door as one caller meets it: the bearer of a token. */
export interface ToolsDoor {
  /** One tool call that must be answered; its answer, read as the shape the caller names. */
  callTool<Answer>(name: string, args: Record<string, unknown>): Promise<Answer>;
  /** One tool call that may be refused: its answer, or the refusal's sentence. */
  askTool<Answer>(name: string, args: Record<string, unknown>): Promise<{ answer: Answer } | { refusal: string }>;
  /** The names of the tools this caller is listed, in the host's order. */
  listedTools(): Promise<string[]>;
}

/** What a tool call's answer carries: its text, and whether the text is a refusal's. */
interface ToolResult {
  isError?: boolean;
  content?: Array<{ text: string }>;
}

export function toolsDoor(port: number, token: string): ToolsDoor {
  /** One request of the door's protocol: its status, its body as it came, and the result the body carries. */
  async function asked<Result>(
    method: string,
    params: Record<string, unknown>,
  ): Promise<{ status: number; body: string; result: Result | undefined }> {
    const response = await fetch(`http://127.0.0.1:${port}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    const body = await response.text();
    const answer: { result?: Result } = JSON.parse(body);
    return { status: response.status, body, result: answer.result };
  }

  return {
    callTool: async <Answer>(name: string, args: Record<string, unknown>): Promise<Answer> => {
      const { status, body, result } = await asked<ToolResult>('tools/call', { name, arguments: args });
      const text = result?.content?.[0]?.text;
      if (status !== 200 || result?.isError === true || text === undefined) {
        throw new Error(`the tool ${name} failed (${status}): ${body}`);
      }
      return JSON.parse(text);
    },
    askTool: async <Answer>(
      name: string,
      args: Record<string, unknown>,
    ): Promise<{ answer: Answer } | { refusal: string }> => {
      const { status, body, result } = await asked<ToolResult>('tools/call', { name, arguments: args });
      const text = result?.content?.[0]?.text;
      if (status !== 200 || text === undefined) {
        throw new Error(`the tool ${name} was not answered (${status}): ${body}`);
      }
      return result?.isError === true ? { refusal: text } : { answer: JSON.parse(text) };
    },
    listedTools: async () => {
      const { status, body, result } = await asked<{ tools?: Array<{ name: string }> }>('tools/list', {});
      if (status !== 200 || result?.tools === undefined) {
        throw new Error(`the tools were not listed (${status}): ${body}`);
      }
      return result.tools.map((tool) => tool.name);
    },
  };
}
