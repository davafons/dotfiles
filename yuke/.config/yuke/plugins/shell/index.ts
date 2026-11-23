import type { ChatView } from "yuke:chat";
import type { PluginContext } from "yuke:plugins";
import { Command } from "yuke:process";
import { type TextEditor, type TextRow, TextView } from "yuke:tui";
import { collect, OUTPUT_LIMIT } from "./output.ts";

function rows(text: string): TextRow[] {
  return text.split("\n").map((line) => ({ segments: [{ text: line }], join: "\n" }));
}

function endText(code: number, signal: string | null): string {
  return signal === null ? `Exit ${code}` : `Stopped by ${signal}`;
}

export function apply(ctx: PluginContext): undefined {
  const tui = ctx.get("tui");
  if (tui === undefined) return;
  const chat = ctx.get("chat");
  const sessions = ctx.get("sessions");
  let running = false;

  let active: ChatView | undefined;
  const stopWatching = chat.addViewWatcher((view, signal) => {
    active = view;
    signal.addEventListener("abort", () => {
      if (active === view) active = undefined;
    }, { once: true });
  });
  ctx.signal.addEventListener("abort", stopWatching, { once: true });

  const runCommand = async (editor: TextEditor, id: ChatView["rootId"], line: string): Promise<void> => {
    const folder = id === undefined ? tui.startup.folder : (await sessions.get(id)).folder;
    if (/^sudo(?:\s|$)/u.test(line)) {
      ctx.notify("error", "The shell plugin needs piped subprocess input for !sudo.");
      return;
    }

    editor.reset({ text: "", spans: [], selection: { anchor: 0, head: 0 } });
    let output = "";
    let status = "Running…";
    let done = false;
    const view = new TextView({ document: { id: "shell", items: [] } });
    const paint = (): void => {
      view.setDocument({
        id: "shell",
        items: [{ id: "output", sections: [{ id: "text", kind: "text", text: output, render: () => rows(output) }] }],
      });
      view.scroll.followTail();
      tui.requestFrame();
    };
    const stop = new AbortController();
    const dialog = tui.dialog({
      title: () => `!${line} · ${status}`,
      body: view,
      scroll: view.scroll,
      rows: Math.max(8, tui.size.height - 2),
      signal: ctx.signal,
      keys: [{ key: "ctrl+c", label: "stop", when: () => !done, run: () => stop.abort() }],
    });
    const signal = AbortSignal.any([stop.signal, dialog.signal]);
    const onText = (text: string): void => {
      output = text;
      paint();
    };
    const child = new Command("/bin/sh", { args: ["-c", line], cwd: folder, signal }).spawn();
    const result = await collect(child, onText);
    done = true;
    status = endText(result.code, result.signal);
    output = result.text;
    paint();
    if (id === undefined) return;
    const handle = await sessions.open(id, { tail: 0, signal: ctx.signal, onEvent: () => {} });
    try {
      await handle.record({
        display: `!${line}\n${status}\n\n${output}`,
        text: `The user ran a command in ${folder}. This is a completed action, not a request.\nCommand: ${line}\n${status}\nOutput (the last ${OUTPUT_LIMIT} characters):\n${output}`,
      });
    } finally {
      handle.close();
    }
  };

  tui.commands.add({
    name: "run",
    description: "Run the draft !command, and save its output in the session",
    enabled: () => {
      const view = active;
      const text = view?.composer.state.text;
      if (view?.sessionId !== view?.rootId) return false;
      return !running && text !== undefined && text.startsWith("!") && text.slice(1).trim() !== "";
    },
    run: () => {
      const view = active;
      if (view === undefined || view.sessionId !== view.rootId) return false;
      const editor = view.composer;
      running = true;
      void runCommand(editor, view.rootId, editor.state.text.slice(1).trim())
        .catch((error: unknown) => ctx.notify("error", error instanceof Error ? error.message : String(error)))
        .finally(() => {
          running = false;
        });
      return;
    },
  });
  tui.keys.add("enter", "run", { in: "composer" });
  return undefined;
}
