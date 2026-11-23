import { readTextFile } from "yuke:fs";
import type { SessionContext } from "yuke:plugins";

const promptPath = decodeURIComponent(new URL("../../SYSTEM.md", import.meta.url).pathname);

export function session(context: SessionContext): void {
  context.addHook("prompt.build", async (event) => {
    const base = (await readTextFile(promptPath, { signal: context.signal })).trim();
    return { sections: { ...event.sections, base } };
  });
}
