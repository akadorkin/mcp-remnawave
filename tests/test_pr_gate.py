"""Unit tests for .github/scripts/pr_gate.py."""
from __future__ import annotations

import importlib.util
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
SCRIPT_PATH = REPO_ROOT / ".github" / "scripts" / "pr_gate.py"


def _load_pr_gate():
    spec = importlib.util.spec_from_file_location("pr_gate", SCRIPT_PATH)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class TestPrGate(unittest.TestCase):
    def setUp(self) -> None:
        self.gate = _load_pr_gate()

    def test_size_limit_ignores_tests_and_markdown(self) -> None:
        changed = {
            "tests/test_big.py": 400,
            "docs/GUIDE.md": 500,
            "scripts/small.py": 200,
        }
        self.assertEqual(self.gate.check_size(changed), [])

    def test_size_limit_flags_over_250_prod_lines(self) -> None:
        problems = self.gate.check_size({"scripts/big.py": 251})
        self.assertEqual(len(problems), 1)
        self.assertIn("251", problems[0])

    def test_has_reason_ignores_html_comments_and_requires_detail(self) -> None:
        commented = "<!-- Large pull request: template hint -->\nHello"
        self.assertFalse(self.gate.has_reason(commented, "Large pull request"))
        too_short = "Large pull request: short"
        self.assertFalse(self.gate.has_reason(too_short, "Large pull request"))
        valid = "Large pull request: Initial rollout of shared PR gate standards"
        self.assertTrue(self.gate.has_reason(valid, "Large pull request"))

    def test_function_sizes_counts_nested_methods(self) -> None:
        src = (
            "class Svc:\n"
            "    def small(self):\n"
            "        return 1\n"
            "def top():\n"
            "    x = 1\n"
            "    return x\n"
        )
        sizes = self.gate.function_sizes(src)
        self.assertEqual(sizes["Svc.small"], 2)
        self.assertEqual(sizes["top"], 3)


if __name__ == "__main__":
    unittest.main()
