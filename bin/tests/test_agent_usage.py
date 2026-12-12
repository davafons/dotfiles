import importlib.machinery
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest


loader = importlib.machinery.SourceFileLoader("agent_usage", str(Path(__file__).parents[1] / "bin/agent-usage"))
spec = importlib.util.spec_from_loader(loader.name, loader)
usage = importlib.util.module_from_spec(spec)
loader.exec_module(usage)


def assistant(message_id, cwd, usage_fields, stamp="2026-12-10T10:00:00Z", model="claude-opus-5-5", session="s1"):
    return json.dumps({
        "type": "assistant",
        "timestamp": stamp,
        "sessionId": session,
        "cwd": cwd,
        "requestId": "req-" + message_id,
        "message": {"id": message_id, "model": model, "usage": usage_fields},
    })


class AgentUsageTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.home = str(Path.home())

    def tearDown(self):
        self.tmp.cleanup()

    def write(self, relative, lines):
        path = self.root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text("\n".join(lines) + "\n")

    def test_counts_a_streamed_message_once_and_prices_its_cache(self):
        fields = {
            "input_tokens": 10,
            "output_tokens": 1_000,
            "cache_read_input_tokens": 1_000_000,
            "cache_creation_input_tokens": 1_000,
            "cache_creation": {"ephemeral_1h_input_tokens": 1_000, "ephemeral_5m_input_tokens": 0},
        }
        line = assistant("m1", f"{self.home}/workspace/shop", fields)
        self.write("p/s1.jsonl", [line, line])

        [row] = list(usage.calls(self.root, "2026-12-09"))

        self.assertEqual(row["project"], "shop")
        self.assertEqual(row["kind"], "main")
        self.assertEqual(row["context"], "300k+")
        self.assertAlmostEqual(row["dollars"]["cache read"], 0.2)
        self.assertAlmostEqual(row["dollars"]["cache write"], 1_000 * 4 * 2 / 1e6)
        self.assertAlmostEqual(row["dollars"]["output"], 1_000 * 20 / 1e6)

    def test_marks_subagent_transcripts_and_skips_older_calls(self):
        fields = {"input_tokens": 5, "output_tokens": 5}
        self.write("p/s1/subagents/agent-a.jsonl", [assistant("m2", "/tmp/x", fields)])
        self.write("p/s2.jsonl", [assistant("m3", "/tmp/x", fields, stamp="2026-12-01T00:00:00Z")])

        rows = list(usage.calls(self.root, "2026-12-09"))

        self.assertEqual([row["kind"] for row in rows], ["subagent"])

    def test_names_app_bundles_and_temporary_folders(self):
        self.assertEqual(usage.project_of("/Users/u/Applications/Claude Bridge.app/Contents/Resources", "/Users/u"), "[Claude Bridge.app]")
        self.assertEqual(usage.project_of("/private/tmp/claude-501/x/scratchpad", "/Users/u"), "[tmp]")
        self.assertEqual(usage.project_of("/Users/u/workspace/kiln/docs", "/Users/u"), "kiln")
        self.assertEqual(usage.project_of("/Users/u/notes", "/Users/u"), "~/notes")

    def test_skips_models_without_a_price(self):
        self.assertIsNone(usage.prices("<synthetic>"))
        self.assertEqual(usage.prices("claude-sonnet-5-5"), (2, 10, 0.1))


if __name__ == "__main__":
    unittest.main()
