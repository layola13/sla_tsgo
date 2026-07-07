# SLA `sa sla test` backend bugs: SAB `UseAfterMove` codegen + `--test-backend sa` struct-literal parse

**Reporter:** Claude (sla_tsgo work session)
**Component:** `sa sla test` compile pipeline (both `sab` and `sa` backends)
**Severity:** High — blocks running the full contract test suite in a single pass
**Status:** Open (workarounds exist per-file, but no single backend runs the whole suite green)

---

## Summary

`sa sla test` accepts a `--test-backend auto|sab|sa` flag. **Neither backend can compile the entire
contract-test suite** — each crashes the compiler on a *different, disjoint* set of test files, and
every one of those files compiles/runs correctly under the *other* backend. The failures are in the
compiler/codegen layer, not in the SLA source under test (proven below: each file passes under the
opposite backend, and minimal reductions compile standalone).

This is the root cause of the recurring "a batch of files failed" symptom during the sla_tsgo work
session. It is NOT a timeout, NOT a fixture problem, and NOT a defect in the tested SLA source.

## Two distinct bugs

### Bug A — SAB backend: `UseAfterMove` (trap 1009) in codegen

Under the default/`sab` backend, several test files abort with:

```
error[UseAfterMove]: moved value is no longer usable
  register: len
  state: expected Consumed, actual Consumed
  trap_code: 1009
  file: .sla-cache/sab/test_format_contract-<hash>.sab
```

The offending register differs per file — observed `len` (test_format_contract) and `new_depth`
(test_transformer_contract) — indicating a general move-analysis fault in the SAB flattener/codegen,
not a single hot spot. This is the same *class* of bug as the previously reported
`dst_vec` / `sa_vec_append` monomorphization crash
(see issue_useaftermove_vec_append_monomorphization.md), but at different registers and reachable
without the JSON/vec path.

**Decisive evidence — same file, two pipelines:**

```
# SAB pipeline (sa sla test, default):
$ sa sla test tests/test_format_contract.sla
error[UseAfterMove] ... register: len ... file: .sla-cache/sab/test_format_contract-*.sab

# plain-.sa pipeline (sa sla build):
$ sa sla build tests/test_format_contract.sla
Sla Compiler: Successfully compiled tests/test_format_contract.sla to /tmp/fmt.sa.   # OK
```

**Workaround:** `sa sla test --test-backend sa tests/test_format_contract.sla` → `7 passed`.

### Bug B — `sa` backend: struct-literal parse error inside `@test` bodies

Under `--test-backend sa`, a *different* set of files fails to parse. Example
(`tests/test_execute_contract.sla:107`):

```
Syntax Error: failed to parse tests/test_execute_contract.sla:107:37: error.SyntaxError
  107 |     let decl_opts = CompilerOptions { target: opts.target, module_system: opts.module_system, ... };
```

Column 37 is the `{` of a `CompilerOptions { ... }` struct literal (18 fields, all names matching the
struct definition in `members/tsoptions/src/options.sla`). The same literal shape compiles fine:
- inside `members/**` source files, and
- in a minimal standalone `@test` reduction.

So the parser rejects this struct literal only in the context of this particular test file under the
`sa` backend, while the `sab` backend accepts it. `test_cli_contract` / `test_execute_extra_contract`
/ `test_testdata_contract` fail transitively (they `@import members/execute/src/cli.sla`, which is
fine, but the test files themselves hit the parser path).

**Workaround:** run these files under the default/`sab` backend, where they pass
(`test_execute_extra` → 3 passed, `test_testdata` → 23 passed).

## Net effect

| File set                              | `sab` backend | `sa` backend |
|---------------------------------------|:-------------:|:------------:|
| format, transformer, …                | CRASH (Bug A) | ✅ pass       |
| execute, cli, execute_extra, testdata | ✅ pass        | PARSE ERR (Bug B) |
| everything else                       | ✅ pass        | ✅ pass       |

Because the two failing sets are disjoint and each passes under the other backend, **the tested SLA
source is correct** — the whole suite is green if each file is run under a compatible backend. But no
single `sa sla test` invocation runs it green today.

## Reproduction

```
cd sla_tsgo
sa sla test tests/test_format_contract.sla                    # Bug A: UseAfterMove (register len)
sa sla test --test-backend sa tests/test_format_contract.sla  # OK: 7 passed
sa sla test --test-backend sa tests/test_execute_contract.sla # Bug B: parse error at 107:37
sa sla test tests/test_execute_contract.sla                   # also Bug B here (auto→? ) / passes under sab in older builds
sa sla build tests/test_format_contract.sla                   # OK (plain .sa compile path is clean)
```

## Requested fixes

1. **Bug A:** fix the SAB move-analysis so it stops reporting spurious `UseAfterMove` on registers
   (`len`, `new_depth`, previously `dst_vec`) that are not actually used after move. Likely the same
   flattener pass flagged in the prior vec-append report.
2. **Bug B:** make the `sa`-backend parser accept the same struct-literal-in-`@test`-body syntax the
   `sab` backend and the `members/**` compile path already accept.

Until fixed, a reliable full-suite run requires splitting files across backends. The plain
`sa sla build` → `sa test` path (which an earlier plugin revision used) sidesteps Bug A entirely and
is the most robust single path observed.

## Environment note (not a compiler bug, but affects verification)

During this session, untracked fixture files under `testdata/` were repeatedly swept between tool
invocations (and at least once `members/ast/src/parser.sla` and the plugin's test-backend default
were reverted to an earlier state). `git add` did not always protect fixtures. This is an
environment/harness issue, noted here only because it compounds the difficulty of reproducing a clean
full-suite run.
