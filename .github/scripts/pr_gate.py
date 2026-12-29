"""Checks that a pull request is small, starts from a failing test, and does not grow large functions.

Modeled on akadorkin/vas3k-kino/.github/scripts/pr_gate.py and adapted for stdlib unittest/pytest/node repos.

Usage:
    PR_TITLE='fix(scope): ...' PR_BODY='...' python3 .github/scripts/pr_gate.py origin/staging

A pull request that has a good reason to break a rule states it on its own line in the PR description:
    Large pull request: <reason>
    Large function: <reason>
    No failing test: <reason>
"""
from __future__ import annotations

import ast
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

MAX_LINES = 250
LARGE_FUNCTION = 60
ROOM_FOR_A_CALL = 5
TEST_TIMEOUT_SEC = 300


def git(*args: str) -> str:
    return subprocess.run(["git", *args], check=True, capture_output=True, text=True).stdout


def is_test(path: str) -> bool:
    parts = Path(path).parts
    return "tests" in parts or Path(path).name.startswith("test_")


def is_production(path: str) -> bool:
    return not is_test(path) and not path.endswith(".md")


def has_reason(body: str, label: str) -> bool:
    visible = re.sub(r"<!--.*?-->", "", body, flags=re.S)
    return re.search(rf"^{label}:[ \t]*\S.{{9,}}$", visible, re.M | re.I) is not None


def changed_lines(base: str) -> dict[str, int]:
    """Return ``path -> added + deleted lines``. Binary files count as 0."""
    result: dict[str, int] = {}
    for row in git("diff", "--numstat", "--no-renames", "-z", base, "HEAD").split("\0"):
        if row:
            added, deleted, path = row.split("\t", 2)
            result[path] = 0 if added == "-" else int(added) + int(deleted)
    return result


def function_sizes(source: str) -> dict[str, int]:
    sizes: dict[str, int] = {}
    if not source.strip():
        return sizes

    def walk(node: ast.AST, prefix: str) -> None:
        for child in ast.iter_child_nodes(node):
            name = prefix
            if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                name = f"{prefix}{child.name}."
                if not isinstance(child, ast.ClassDef):
                    size = (child.end_lineno or child.lineno) - child.lineno + 1
                    sizes[name[:-1]] = max(size, sizes.get(name[:-1], 0))
            walk(child, name)

    walk(ast.parse(source), "")
    return sizes


def source_at(ref: str, path: str) -> str:
    shown = subprocess.run(["git", "show", f"{ref}:{path}"], capture_output=True, text=True)
    return shown.stdout if shown.returncode == 0 else ""


def check_size(changed: dict[str, int]) -> list[str]:
    total = sum(count for path, count in changed.items() if is_production(path))
    if total <= MAX_LINES:
        return []
    return [
        f"{total} changed production lines, the limit is {MAX_LINES}. "
        "Split the PR, or add 'Large pull request: <reason>'."
    ]


def check_functions(base: str, changed: dict[str, int]) -> list[str]:
    problems: list[str] = []
    for path in changed:
        if not path.endswith(".py") or not is_production(path):
            continue
        before = function_sizes(source_at(base, path))
        for name, size in function_sizes(source_at("HEAD", path)).items():
            if size > LARGE_FUNCTION and size > before.get(name, 0) + ROOM_FOR_A_CALL:
                problems.append(
                    f"{path}: {name} has {size} lines (before: {before.get(name, 0)}). "
                    "Extract a helper function and call it here, or add 'Large function: <reason>'."
                )
    return problems


def _use_pytest() -> bool:
    if not shutil.which("pytest"):
        return False
    return Path("pytest.ini").exists() or Path("pyproject.toml").exists()


def test_commands(changed: dict[str, int]) -> list[tuple[list[str], str]]:
    """Return ``(command, PYTHONPATH)`` for changed unit test files."""
    py_files: list[str] = []
    js_files: list[str] = []
    for path in sorted(changed):
        p = Path(path)
        if not is_test(path) or not p.exists() or "staging" in p.name or "e2e" in p.parts:
            continue
        if path.endswith(".test.mjs"):
            js_files.append(path)
        elif p.name.startswith("test_") and path.endswith(".py"):
            py_files.append(path)

    commands: list[tuple[list[str], str]] = []
    if js_files:
        commands.append((["node", "--test", *js_files], "."))
    if py_files:
        py_path = os.pathsep.join(
            d for d in (".", "src", "scripts", "modules") if Path(d).exists()
        ) or "."
        if _use_pytest():
            commands.append(([sys.executable, "-m", "pytest", "-q", *py_files], py_path))
        else:
            commands.append(([sys.executable, "-m", "unittest", *py_files], py_path))
    return commands


def fails_on_old_code(base: str, changed: dict[str, int], commands: list[tuple[list[str], str]]) -> bool:
    """Run changed tests against the old production code in a detached worktree."""
    with tempfile.TemporaryDirectory() as tmp:
        old = Path(tmp) / "old"
        git("worktree", "add", "--quiet", "--detach", str(old), "HEAD")
        try:
            for path in filter(is_production, changed):
                exists_in_base = (
                    subprocess.run(["git", "cat-file", "-e", f"{base}:{path}"], capture_output=True).returncode == 0
                )
                if exists_in_base:
                    subprocess.run(["git", "checkout", "--quiet", base, "--", path], cwd=old, check=True)
                else:
                    (old / path).unlink(missing_ok=True)
            for command, python_path in commands:
                print("on the old code:", " ".join(command[-3:]), flush=True)
                env = {**os.environ, "PYTHONPATH": python_path}
                try:
                    code = subprocess.run(command, cwd=old, env=env, timeout=TEST_TIMEOUT_SEC).returncode
                except subprocess.TimeoutExpired:
                    return True
                if code != 0:
                    return True
        finally:
            git("worktree", "remove", "--force", str(old))
    return False


def check_red_test(base: str, title: str, changed: dict[str, int]) -> list[str]:
    if not re.match(r"(fix|feat)(\([^)]*\))?!?:", title) or not any(map(is_production, changed)):
        return []
    commands = test_commands(changed)
    if not commands:
        return ["A fix or feature needs a test. Add one, or add 'No failing test: <reason>'."]
    if fails_on_old_code(base, changed, commands):
        return []
    return ["The changed tests also pass without the change, so they do not prove it."]


def main() -> int:
    if len(sys.argv) < 2:
        print("usage: pr_gate.py <base-ref>", file=sys.stderr)
        return 2
    title, body = os.environ.get("PR_TITLE", ""), os.environ.get("PR_BODY", "")
    base = git("merge-base", sys.argv[1], "HEAD").strip()
    changed = changed_lines(base)
    problems: list[str] = []
    if not has_reason(body, "Large pull request"):
        problems += check_size(changed)
    if not has_reason(body, "Large function"):
        problems += check_functions(base, changed)
    if not has_reason(body, "No failing test"):
        problems += check_red_test(base, title, changed)
    for problem in problems:
        print(f"FAIL {problem}")
    if not problems:
        print("Pull request gate passed.")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
