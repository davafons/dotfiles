import type { ChildProcess } from "yuke:process";

/** The last characters of the output that a command keeps. */
export const OUTPUT_LIMIT = 48_000;

/** The output of a command as one text, and its end. */
export interface Collected {
  readonly text: string;
  readonly code: number;
  readonly signal: string | null;
}

/**
 * Read stdout and stderr of `child` until its end. `onText` gets the text so far at each chunk. The text keeps the last
 * `OUTPUT_LIMIT` characters, without terminal escapes.
 */
export async function collect(child: ChildProcess, onText: (text: string) => void): Promise<Collected> {
  let text = "";
  const read = async (stream: ReadableStream<Uint8Array>): Promise<void> => {
    const decoder = new TextDecoder();
    const reader = stream.getReader();
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      text = (text + plain(decoder.decode(chunk.value, { stream: true }))).slice(-OUTPUT_LIMIT);
      onText(text);
    }
  };
  await Promise.all([read(child.stdout), read(child.stderr)]);
  const status = await child.status;
  return { text, code: status.code, signal: status.signal };
}

/** `text` without terminal escapes and control characters, with tabs as spaces. */
export function plain(text: string): string {
  return (
    text
      // biome-ignore lint/suspicious/noControlCharactersInRegex: the pattern matches terminal escapes.
      .replace(/\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[@-_]/gu, "")
      .replace(/\r\n/gu, "\n")
      .replace(/\t/gu, "  ")
      // biome-ignore lint/suspicious/noControlCharactersInRegex: the pattern removes control characters.
      .replace(/[\x00-\x08\x0b-\x1f\x7f]/gu, "")
  );
}
