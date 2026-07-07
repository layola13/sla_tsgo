# sla_tsgo Tasks

## Rules

- Use `SA_PLUGIN_DEV=1 sa sla ...` for check, test, and build commands.
- Do not introduce C/C++/extern or third-party runtime dependencies; `sa_std` and native SA APIs are allowed.
- Do not run unbounded loops or repeated full-suite test loops. Prefer targeted tests for touched modules, then a bounded broader pass when needed.
- Every feature/subsystem change must update `progress.md` in the same change.
- Upstream `typescript-go` source and `/home/vscode/projects/mnt/tsgo.code_index/__index__.py` are the authority for architecture and semantics.
- Port by Go package boundary first: keep an explicit Go package -> SLA member map, preserve upstream names/data structures/control flow where SLA permits, and document any required representation difference.
- Summary/count helpers are temporary scaffolding only. They may keep tests moving, but they must not be marked as parity or completion for a subsystem that still lacks the retained Go state model.
- Before expanding an LS feature surface, check whether the required upstream `Program`, `Project`/snapshot, checker, module resolver, package-json cache, or AST state is missing; prefer adding that state over adding another summary facade.

## Active

- Rebaseline the port against original `typescript-go` architecture and semantics before adding more feature summaries.
- Build the retained core state path needed by language-service parity: `compiler.Program`, `project.Project`/snapshot/session, `ls.LanguageService`, checker services, `module.Resolver`, package-json cache, and modulespecifier host/options/preferences.
- Convert existing feature-specific members (`navigation`, `hover`, `rename`, `semantictokens`, etc.) from independent summary facades into files/helpers owned by the Go-aligned `ls` member unless a real upstream package boundary exists.
- Keep current summary contracts as scaffolding/regression pressure, but label them as non-final until they consume the Go-aligned state model.
- Add a protocol-facing conversion layer for any remaining LS result shapes that still leak module-internal details.
- Keep README build/test instructions aligned with `SA_PLUGIN_DEV=1 sa sla help`.

## Verification Cadence

- For touched modules: run `SA_PLUGIN_DEV=1 sa sla check <file>` when useful.
- For touched tests: run `SA_PLUGIN_DEV=1 sa sla test <test-file>`.
- For dispatch-facing changes: include `tests/test_execute_contract.sla` and `tests/test_cli_contract.sla` when relevant.
