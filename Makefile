GITLEAKS ?= $(shell [ -x /usr/local/bin/gitleaks ] && echo /usr/local/bin/gitleaks || command -v gitleaks)

.PHONY: hooks check check-docs test build audit security-scan

hooks:
	git config core.hooksPath .githooks
	@echo "Git hooks enabled (.githooks)."

check: check-docs
	@test -x .githooks/pre-push || (echo "ERROR: .githooks/pre-push is not executable" && exit 1)
	@grep -q "CHANGE_ME" .env.example || (echo "ERROR: .env.example must use CHANGE_ME placeholders" && exit 1)
	@test -L .claude/skills/mcp-change || (echo "ERROR: .claude/skills/mcp-change symlink missing" && exit 1)
	@echo "Repository structure and hygiene checks passed."

check-docs:
	@python3 -c 'import pathlib, re, sys; root = pathlib.Path("."); req = ["README.md", "AGENTS.md", "CLAUDE.md", "GEMINI.md", "SECURITY.md", ".gitignore", ".env.example", ".githooks/pre-push", ".github/pull_request_template.md", ".github/workflows/ci.yml", ".agents/skills/mcp-change/SKILL.md", "Makefile", "docs/TOOLS.md", "docs/ARCHITECTURE.md", "docs/SECURITY_MODEL.md", "docs/DEPLOYMENT_GUIDE.md", "docs/RELEASE_PROCESS.md", "docs/CONTRIBUTING.md"]; missing = [f for f in req if not (root / f).exists()]; link_re = re.compile(r"\[[^\]]+\]\(([^)#]+)(?:#[^)]*)?\)"); broken = [f"{md}: {t}" for md in sorted(root.rglob("*.md")) if "node_modules" not in md.parts for t in link_re.findall(md.read_text(encoding="utf-8")) if not t.startswith(("http://", "https://", "mailto:")) and not (md.parent / t).resolve().exists()]; sys.exit(f"Missing: {missing}\nBroken: {broken}") if (missing or broken) else print(f"check-docs OK: {len(req)} required files present, 0 broken markdown links.")'

build:
	npm run build

test:
	npm test

audit:
	npm audit --omit=dev --audit-level=critical

security-scan:
	$(GITLEAKS) detect --no-banner --redact --verbose --source .
