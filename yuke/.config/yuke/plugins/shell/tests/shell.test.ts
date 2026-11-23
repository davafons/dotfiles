import type { ChatService } from "yuke:chat";
import { assert, assertEquals, createFrame, createHost, reply, test, waitForSettled } from "yuke:test";

test("a composer command saves its output and gives the model context only on the next turn", async () => {
  using frame = createFrame({ width: 100, height: 40 });
  let chat: ChatService | undefined;
  await using host = await createHost({
    frame,
    plugins: [
      { bundled: "chat" },
      { folder: `${import.meta.dirname}/..` },
      { name: "probe", uses: ["chat"], apply(ctx) { chat = ctx.get("chat"); } },
    ],
    replies: [reply.text("Seen.")],
  });
  assert(chat !== undefined);
  const session = await host.openSession();
  frame.start();
  await chat.show(session.id);
  frame.paste("!printf yuke-shell-record");
  frame.key("enter");
  for (let attempt = 0; attempt < 150; attempt++) {
    await waitForSettled();
    if (session.transcript.entries.some((entry) => entry.kind === "input" && entry.inputKind === "record")) break;
    if (host.notices.some((notice) => notice.level === "error")) break;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  const before = {
    requests: host.requests.length,
    recorded: session.transcript.entries.some((entry) => entry.kind === "input" && entry.inputKind === "record"),
    errors: host.notices.filter((notice) => notice.level === "error").map((notice) => notice.text),
  };
  await session.sendMessage("What did the command print?");
  assertEquals(before, { requests: 0, recorded: true, errors: [] });
  assert(host.requests[0]?.messages.some(({ text }) =>
    text.includes("\nyuke-shell-record") && text.endsWith("What did the command print?")
  ));
});
