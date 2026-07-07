# sla_tsgo Current Plan

Updated: 2026-07-07

## Reference Baseline

- Project task source: `/home/vscode/projects/mnt/sla_tsgo/tasks.md`
- Running progress source: `/home/vscode/projects/mnt/sla_tsgo/progress.md`
- Upstream README source: `/home/vscode/projects/mnt/typescript-go/README.md`
- Upstream index source: `/home/vscode/projects/mnt/tsgo.code_index/__index__.py`

The upstream README currently marks Language Service as `in progress` and API as `not ready`, while parsing, type checking, emit, declaration emit, build mode, and incremental build are listed as done. `sla_tsgo` should therefore keep moving language-service features forward without pretending full parity exists.

## Architecture Correction / 1:1 Policy

User direction on 2026-07-07 supersedes summary expansion: pause broad feature-surface growth and rebaseline against original `typescript-go` architecture and semantics.

- Upstream Go source is the authority. The generated Go index is only a navigation aid; exact behavior must be confirmed in `/home/vscode/projects/mnt/typescript-go` source before implementation claims.
- Preserve Go package boundaries where possible. A subsystem is not parity-complete until its SLA member layout, public entry points, core data structures, and control flow correspond to the upstream Go package semantics.
- Treat existing `*Summary` helpers as scaffolding/regression pressure. They are useful tests, but they are not final parity for LS/compiler behavior when retained AST, checker, project, module-resolution, package-json, or program state is missing.
- Prefer implementing the retained state model over adding more count-only helpers. New summaries are allowed only when explicitly labeled temporary and tied to a planned replacement by the Go-aligned implementation.
- If SLA representation must differ, record the reason and preserve upstream observable behavior.

Current package-boundary audit:

- Go `internal/compiler` -> SLA `members/compiler`: currently a thin pipeline, missing full `Program` state, file loader/include processing, checker pool, project references, and ProgramLike behavior.
- Go `internal/project` -> SLA `members/project`: currently session-oriented, missing project collection, snapshots, overlay FS, parse cache, owner/config registries, watch/update lifecycle.
- Go `internal/ls` -> SLA `members/ls` plus many feature-specific members: current split (`navigation`, `hover`, `rename`, `semantictokens`, etc.) is feature-surface driven rather than Go-package driven; target is to move LS behavior behind a Go-shaped `LanguageService` over retained Program/project/checker state.
- Go `internal/lsp` / `internal/api` -> SLA `members/protocol` and `members/execute`: currently protocol constants and dispatch summaries; target is server/API session semantics and request handling shape, not only method IDs.
- Go `internal/module`, `internal/modulespecifiers`, `internal/packagejson`, `internal/tspath` -> matching SLA members exist, but much module-specifier behavior is summary-only and lacks `ModuleSpecifierGenerationHost`, package-json cache traversal, resolver cache, and real candidate/file state.
- Go `internal/parser`, `internal/scanner`, `internal/ast` -> SLA `members/ast`: currently simplified and partly merged; target should follow retained SourceFile/node/symbol/position-map structures before LS features depend on exact spans.
- Go `internal/checker` -> SLA `members/checker`: currently helper-level type summaries; target is checker services/symbol/type structures used by LS and emit.

## Current Focus

1. Stop expanding feature summaries as the default path.
2. Restore Go 1:1 architecture and semantics around the retained core state chain: parser/AST -> binder/checker -> compiler.Program -> project snapshot/session -> ls.LanguageService -> lsp/api dispatch.
3. Keep protocol-facing conversion layers out of module-internal result shapes, but only after the underlying Go-shaped LS result exists.
4. Prefer focused contract tests for touched modules, using `--test-backend sa` as the fallback while SAB is under development.
5. Keep README, `progress.md`, and this plan synchronized with each feature or architecture correction.

## Completed This Iteration

- Added parser-level import specifier scanning and constructor-time Program import resolution: `parse_import_specifiers(...)` retains up to two static import specifier slices, and `program_new_single_file(...)` / `program_new_two_files(...)` now consume them to fill retained `resolvedModules` through the real module resolver during Program construction.
- Connected `compiler.Program` retained resolver/cache state to real module and package-json paths: `program_resolve_module(...)` now calls `members/module.resolve_module(...)` using a containing-file-derived directory, and `program_cache_package_json_from_path(...)` now reads package-json metadata through `members/packagejson` before retaining it on `ProgramProcessedFilesRetained`.
- Moved module relative resolution closer to Go `Resolver.ResolveModuleName` semantics by resolving relative specifiers against the containing directory with shared `tspath.ToPath` normalization. Restored package-json imports exact/wildcard parsing through a packagejson-owned path API and ownership-safe JSON key copies.
- Added a retained `ProgramProcessedFilesRetained` metadata slice behind `compiler.Program`, matching the Go `processedFiles` direction for resolver-owned `resolvedModules`, `typeResolutionsInFile`, and package-json cache state. The new lookup APIs key resolved modules/type references by containing file path, specifier/name, and resolution mode, while package-json cache lookup uses the shared `tspath.ToPath`-style path key.
- Completed the local file URL DOS volume root slice for shared `members/tspath`: `file:///c:`, `file://localhost/c:`, `%3a`, and `%3A` volume separators now match Go `GetRootLength`, root-only file URL volumes normalize with a trailing slash, and non-local authorities keep URL authority-root behavior. Retained `Program` lookup now resolves local file URL volume paths through the shared path key.
- Extended shared `members/tspath` root semantics toward Go `GetRootLength`: UNC roots, URL authority roots, and untitled `^/` paths now count as rooted for absolute checks and for `ToPath` base-join decisions. Retained `Program` lookup now keeps `file://server/...` and `//server/...` paths out of `current_directory` while still normalizing path segments.
- Moved retained `Program` lookup onto a shared `members/tspath` path-key helper: `path_to_path(...)` / `path_to_path_eq(...)` now cover the main Go `tspath.ToPath` path for rooted-vs-relative inputs, current-directory joining, slash cleanup, `.` / `..` segment normalization, and case-sensitive/case-insensitive canonical bytes. `LanguageService` active-file lookup now resolves normalized relative names through the retained `Program`. This is still not full `tspath` parity for URL/UNC/root edge cases.
- Added length-aware `path_extension_kind_len(...)` and routed `members/module/src/resolver.sla` through it so full file paths are classified by suffix instead of the old no-length extension pointer helper.
- Added current-directory-aware retained source-file lookup for `Program.GetSourceFile` parity: relative file queries now resolve against `ProgramOptions.current_directory` before searching the retained source-file set, and `LanguageService` active-file lookup uses that behavior through its owned `Program`. This is an explicit bridge toward upstream `tspath.ToPath`, not a replacement for full path canonicalization.
- Extended retained `Program` source files toward Go `processedFiles.files/filesByPath`: fixed capacity is now two source files, source-file order is queryable, lookup searches both retained files, `HasSameFileNames`-style filename casing checks are exact, and `LanguageService` active-file lookup can resolve the second retained source file.
- Extended the retained `Program` owner with `ProgramSourceFile`, single-file Program construction, `GetSourceFile` / `GetSourceFileByPath`-style lookup, and case-sensitive/case-insensitive path matching; `LanguageService` now resolves its active source file through the retained `Program`.
- Added Go-aligned retained state shells for `internal/compiler.ProgramOptions` / `Program` and `internal/ls.LanguageService`: `Program` now owns the existing `ProgramState` as a compatibility view plus placeholders for checker pool, module resolver, package-json cache, and source-file ownership, while `LanguageService` now owns a `Program` instead of only exposing parse-result feature facades.
- Added call hierarchy summaries for prepare, incoming calls, and outgoing calls in `members/callhierarchy/src/callhierarchy.sla`.
- Added a separate LS call hierarchy facade in `members/ls/src/callhierarchy.sla`.
- Added LSP call hierarchy method IDs and advertised call hierarchy provider capability.
- Added execute dispatch handler tags for call hierarchy LSP methods.
- Added `tests/test_callhierarchy_contract.sla` and extended LS/protocol/execute contract coverage.
- Added navigation/search summaries for definitions, references, find-all-references, and workspace symbols in `members/navigation/src/navigation.sla`.
- Extended navigation with typeDefinition, sourceDefinition, implementation, and `Location` vs `DefinitionLink` link-count summaries modeled after Go upstream definition/source-definition/implementation handlers.
- Wired navigation result counts/file counts/kinds/link counts through the LS facade and extended `tests/test_navigation_contract.sla` / `tests/test_ls_contract.sla`.
- Routed `LSP_REFERENCES` through the existing `ls_get_references(parse, 1)` navigation summary with explicit execute handler tag 35 instead of the generic phase-3 completion fallback.
- Added LSP `workspaceSymbol/resolve` protocol surface, workspace-symbol resolve capability reporting, phase classification, and execute dispatch tags for `workspace/symbol` and `workspaceSymbol/resolve`.
- Added selection range summaries in `members/selectionrange/src/selectionrange.sla`, wired LS facade range/parent/position counts, advertised `selection_range_provider`, added `LSP_SELECTION_RANGE = 29`, and routed execute dispatch through handler tag 17.
- Added linked editing range summaries in `members/linkedediting/src/linkedediting.sla`, wired LS facade linked range/word-pattern counts, advertised `linked_editing_range_provider`, added `LSP_LINKED_EDITING_RANGE = 30`, and routed execute dispatch through handler tag 18.
- Added folding range summaries in `members/foldingrange/src/foldingrange.sla`, wired LS facade folding range totals and per-kind counts, advertised `folding_range_provider`, added `LSP_FOLDING_RANGE = 31`, and routed execute dispatch through handler tag 19.
- Added CodeLens summaries in `members/codelens/src/codelens.sla`, wired LS facade CodeLens counts and resolve command/location counts, advertised `code_lens_provider` and `code_lens_resolve_provider`, added `LSP_CODE_LENS_RESOLVE = 32`, and routed execute dispatch through handler tags 20/21.
- Added inlay hint summaries in `members/inlayhints/src/inlayhints.sla`, wired LS facade type/parameter/value hint counts plus label/padding counts, advertised `inlay_hint_provider`, added `LSP_INLAY_HINT = 33`, and routed execute dispatch through handler tag 22.
- Added semantic token summaries in `members/semantictokens/src/semantictokens.sla`, wired LS facade token/data/legend/full/range counts, advertised semantic token provider/full/range capabilities, added `LSP_SEMANTIC_TOKENS_FULL = 34` and `LSP_SEMANTIC_TOKENS_RANGE = 35`, and routed execute dispatch through handler tags 23/24.
- Added rename summaries in `members/rename/src/rename.sla`, wired LS facade edit/file/range/placeholder/rename-file/prepare counts, advertised `rename_prepare_provider`, added `LSP_PREPARE_RENAME = 36`, and routed execute dispatch through handler tags 25/26 for rename and prepareRename.
- Added `workspace/willRenameFiles` protocol coverage, advertised `workspace_will_rename_files_provider`, added `LSP_WORKSPACE_WILL_RENAME_FILES = 37`, and routed execute dispatch through handler tag 27 using the existing file-rename summary.
- Added `LSP_IMPLEMENTATION = 38` and `LSP_SOURCE_DEFINITION = 39`, advertised implementation/source-definition providers, and routed definition/typeDefinition/sourceDefinition/implementation through explicit execute handler tags 28/29/30/31.
- Added signature help summaries in `members/signaturehelp/src/signaturehelp.sla`, wired LS facade signature/parameter/label/documentation/trigger counts, advertised trigger/retrigger capability counts `3/1`, and routed `LSP_SIGNATURE_HELP` through execute handler tag 32.
- Added hover summaries in `members/hover/src/hover.sla`, wired LS facade hover/quick-info/documentation/range/markup/verbosity/truncation counts, and routed `LSP_HOVER` through explicit execute handler tag 33 instead of the generic phase-3 fallback.
- Added VS onAutoInsert summaries in `members/autoinsert/src/autoinsert.sla`, wired LS facade edit/range/snippet/trigger/closing-kind counts, advertised `vs_on_auto_insert_provider` with trigger count `1`, and routed `LSP_VS_ON_AUTO_INSERT` through execute handler tag 34.
- Completed the LSP formatting family by adding `LSP_ON_TYPE_FORMATTING = 41`, range/on-type formatting capability reporting, LS range/on-type formatting helpers, and explicit execute handler tags 36/37 for range/on-type formatting.
- Added LSP completion resolve coverage by advertising `completion_resolve_provider`, adding LS resolve/detail/documentation/auto-import edit/item-data summary fields and `ls_resolve_completion(...)`, and routing `LSP_COMPLETION_RESOLVE` through explicit execute handler tag 38 instead of the generic phase-3 fallback.
- Added LSP multi-document highlight and VS references coverage with `LSP_VS_REFERENCES = 42`, `LSP_MULTI_DOCUMENT_HIGHLIGHT = 43`, capability flags for VS references/custom multi-document highlights, empty `filesToSearch` fallback to the current file, LS helpers `ls_get_multi_document_highlights(...)` and `ls_get_vs_references(...)`, `NAV_KIND_VS_REFERENCES`, and explicit execute handler tags 39/40.
- Restored execute/cli SA backend gates after compiler-side execute blockers were fixed upstream by replacing CLI flag matching with length-aware pointer comparison via `parse_arg_with_len(...)`; `test_execute_contract.sla` (49), `test_execute_extra_contract.sla` (23), and `test_cli_contract.sla` (8) now pass with `--test-backend sa`.
- Restored the large LS aggregate `ls_on_auto_insert(...)` assertions after the compiler-side scanner `RegisterRedefinition` issue was fixed upstream; `test_ls_contract.sla` now covers VS onAutoInsert tag and fragment summaries directly and passes as a 63-test SA backend gate.
- Aligned document-symbol protocol `SymbolKind` conversion with Go upstream `internal/ls/symbols.go`, adding source-file, namespace/module, type-alias, parameter, arrow-function, property-assignment, and default-variable protocol mappings while preserving the raw filtering helper.
- Added document-symbol response shaping for Go upstream hierarchical `DocumentSymbol` vs legacy flat `SymbolInformation` behavior. `LanguageServiceResult` now carries document-symbol response kind and flat container-name counts through `ls_get_document_symbols_with_capability`; direct summary contract is blocked by an SLA cleanup issue tracked in compiler docs, while the LS facade path is covered.
- Expanded module specifier ranking/sorting against Go upstream `internal/ls/autoimport/fix.go`, including relative preference, `node:` core-module preference, barrel re-export risk, directory separator count, `./` sorting, lexical comparison, and import-kind tie-break.
- Added module specifier node_modules path-part helpers, package-name slicing, declaration/TS/JS extension detection, and entrypoint ending processing against Go upstream `internal/modulespecifiers/util.go` and `internal/module/resolver.go`.
- Started module specifier candidate-generation scaffolding against Go upstream `internal/modulespecifiers/specifiers.go`: path relativity/bare checks, ignored/node_modules path detection, node_modules package-root summary, and local relative-vs-non-relative choice summaries. The previous direct-test cleanup issue is now marked fixed in `sa_plugin_sla/docs/module_specifier_subpath_match_memoryleak_issue_cn.md`, and the downstream direct helper contracts have been restored in `tests/test_modulespecifiers_contract.sla`, which now passes with 24 tests under `--test-backend sa`.
- Added module-specifier package exports/imports and paths/baseUrl matching summaries against Go upstream `internal/modulespecifiers/specifiers.go`: exact/directory/pattern subpath key modes, package `imports` key validation including `#/` gating, star-substitution length summaries, and `paths` pattern-to-key result length summaries. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 28 tests.
- Added module-specifier target path generation summaries for Go upstream `tryGetModuleNameFromExportsOrImports` hits: exact, directory, and pattern result lengths, captured fragment lengths, package/target `*` indexes, and directory join separator requirements. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 31 tests.
- Added module-specifier single-path candidate generation summaries for Go upstream `computeModuleSpecifiers(...)`: existing import reuse and non-relative suppression, redirect bare package early stop, paths/redirect/node_modules/relative bucket counts, baseUrl node_modules demotion, and non-portable relative withholding. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 37 tests.
- Added module-specifier two-path candidate generation summaries for Go upstream `computeModuleSpecifiers(...)`: existing-import scan across paths, global `importedFileIsInNodeModules` relative gating, first-candidate selected lengths, paths-over-node_modules bucket priority, and redirect bare package early return across two paths. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 42 tests.
- Added auto-import fix sorting summaries for Go upstream `CompareFixesForSorting(...)` / `CompareFixesForRanking(...)`: fix-kind ordering precedes module specifier sorting, and same-kind fixes fall through to the existing preference-aware module specifier ranking/sorting chain. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 46 tests.
- Added local module specifier option summaries for Go upstream `getLocalModuleSpecifier(...)`: paths-only early empty results, rootDirs candidate priority before fallback relative paths, relative-preference paths-only empty behavior, package-json `imports` priority over `paths`, paths-only skipping package-json imports, and baseUrl same-volume gating. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 52 tests.
- Added external-non-relative local module specifier boundary summaries for Go upstream `getLocalModuleSpecifier(...)`: empty/relative maybe-non-relative fallback, exclusion precedence, cross-project non-relative selection, cross-package non-relative selection, and same project/package relative fallback. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 57 tests.
- Added module-specifier target resolution-order summaries for Go upstream `tryGetModuleNameFromExportsOrImports(...)`: exact matching tries JS-extension-swapped targets before TS source paths, exact declaration matches preserve the package name, directory/pattern matching respects `preferTsExtension`, package-json `imports` output paths are tried before declaration paths, and directory/pattern declaration matches rewrite declaration extensions to JS-extension lengths. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 63 tests.
- Added module-specifier package exports/imports traversal summaries for Go upstream `tryGetModuleNameFromExportsOrImports(...)` array/object branches: array traversal stops at the first non-empty recursive result; object traversal respects entry order, skips unmatched conditions, continues after empty matching results, accepts default/direct conditions, and only accepts `types@...` keys when the `types` condition is present and the versioned key is applicable. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 69 tests.
- Added module-specifier package-json directory attempt summaries for Go upstream `tryDirectoryWithPackageJson(...)`: no-package-json index files select the package root, package-json `exports` can return verbatim or block node_modules naming, `typesVersions` can rewrite the module file or block main-entry package-root selection, `typings` is prioritized over `types`/`main`, and `type: "module"` disables the deprecated directory-main index fallback. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 76 tests.
- Added module-specifier `paths` candidate-order summaries for Go upstream `tryGetModuleNameFromPaths(...)`: allowed-ending candidate order, pattern-star replacement lengths, relative `*` capture rejection, appended filename candidates when path mapping patterns include extensions, non-pattern exact matches, and minimal-ending validation. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 82 tests.
- Added module-specifier node_modules package-name/accessibility summaries for Go upstream `tryGetModuleNameAsNodeModule(...)`: raw vs public specifier lengths, `@types` package-name conversion including scoped `__` unmangling, source-directory accessibility, global typings cache blocking, and redirect rejection unless a package root was selected. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 87 tests.
- Added module-specifier local candidate bucket summaries for Go upstream `computeModuleSpecifiers(...)`: redirect local specifiers enter the redirect bucket, bare `paths` candidates enter the paths bucket, baseUrl-generated specifiers containing `/node_modules/` are demoted to relative, monorepo/symlink relative candidates are withheld when another path is in node_modules, and auto-import/node_modules-path exceptions admit those relatives. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 93 tests.
- Added module-specifier node_modules package-json directory loop summaries for Go upstream `tryGetModuleNameAsNodeModule(...)` repeated `tryDirectoryWithPackageJson(...)` attempts: blocked exports stop immediately, verbatim exports return immediately, later directory levels can select package roots, exhausted attempts fall back through `processEnding`, and later blocked attempts preserve the first `moduleFileToTry`. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 98 tests.
- Added module-specifier package `exports` entry summaries for Go upstream `tryGetModuleNameFromExports(...)`: `exports.IsSubpaths()` entry routing, subpath map traversal and first-hit modes, root exact fallback after subpath misses, condition-object root fallback, mixed invalid-key fallback, and no-root unmatched results. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 103 tests.
- Added module-specifier package-json `imports` entry routing summaries for Go upstream `tryGetModuleNameFromPackageJsonImports(...)`: `resolvePackageJsonImports` and package-json presence early exits, non-object imports rejection, invalid key skips including `#/` module-resolution gating, first non-empty entry selection with exact/directory/pattern modes, object-kind visibility, and `preferTsExtension` pass-through. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 111 tests.
- Added module-specifier exports/imports value-type dispatch summaries for Go upstream `tryGetModuleNameFromExportsOrImports(...)`: string target dispatch, array/object recursive dispatch summaries, not-present/null empty results, primitive invisible results, target/traversal source propagation, and `isImports`/`preferTsExtension` pass-through. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 117 tests.
- Added module-specifier allowed-ending ordering summaries for Go upstream `GetAllowedEndingsInPreferredOrder(...)` and `prefersTsExtension(...)`: ESM+NodeNext forced JS/TS extension ordering, JS/TS/Index/Minimal preferred-ending order, `allowImportingTsExtensions` participation, and the TS-only `prefersTsExtension` false edge. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 124 tests.
- Added module-specifier ending preference summaries for Go upstream `getPreferredEnding(...)`, `getModuleSpecifierEndingPreference(...)`, `inferPreference(...)`, and `usesExtensionsOnImports(...)`: old-import `.js` and `/index` precedence, ESM+NodeNext required extensions, explicit minimal/index bypasses, explicit JS preference choosing TS when allowed unless existing imports prefer JS, no-TS-permission extension import mapping to JS, CommonJS+NodeNext relative-import inference skips, and unsupported extensionless-resolution import skips. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 132 tests.
- Added module-specifier relative preference summaries for Go upstream `getModuleSpecifierPreferences(...)`: old import specifier precedence over user settings, Go-style `IsExternalModuleNameRelative` handling including rooted disk paths and URL exclusions, user `relative`/`non-relative`/`project-relative`/default mapping, and auto-import exclude-regex count preservation. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 139 tests.
- Added module-specifier file-name enumeration summaries for Go upstream `GetEachFileNameOfModule(...)`: project-reference redirect precedence, redirect target ordering, ignored-path filtering only when a clean alternative exists, symlink result ordering under `preferSymlinks`, and node_modules/redirect/symlink result flags. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 144 tests.
- Added module-specifier non-JS declaration real-filename summaries for Go upstream `TryGetRealFileNameForNonJSDeclarationFileName(...)`: `.d.json.ts` and `.module.d.css.ts` remapping lengths/indices plus standard `.d.ts`, missing `.d.`, and non-`.ts` rejection reasons. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 148 tests.
- Added module-specifier rootDirs relative summaries for Go upstream `getPathsRelativeToRootDirs(...)`, `getRelativePathIfInSameVolume(...)`, and `isPathRelativeToParent(...)`: rootDir-relative path lengths, selected root index, same-volume parent-relative skips, cross-volume root skips, and case-sensitive vs case-insensitive matching. `tests/test_modulespecifiers_contract.sla --test-backend sa` now passes with 152 tests.
- Rechecked compiler docs for the prior execute `UnknownRegister` / `parse_tsconfig_from_path` cleanup blockers; both are marked fixed upstream, so they are no longer active `sla_tsgo` blockers.

## Verification Snapshot

Passing:

```sh
SA_PLUGIN_DEV=1 sa sla test tests/test_callhierarchy_contract.sla
SA_PLUGIN_DEV=1 sa sla test tests/test_selectionrange_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_linkedediting_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_foldingrange_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_codelens_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_inlayhints_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_semantictokens_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_rename_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_documentsymbols_contract.sla
SA_PLUGIN_DEV=1 sa sla test tests/test_navigation_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_signaturehelp_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_hover_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_autoinsert_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_format_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_documenthighlights_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_navigation_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_compiler_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_ls_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_protocol_contract.sla
SA_PLUGIN_DEV=1 sa sla test tests/test_protocol_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_execute_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_execute_extra_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_cli_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla check members/selectionrange/src/selectionrange.sla
SA_PLUGIN_DEV=1 sa sla check members/linkedediting/src/linkedediting.sla
SA_PLUGIN_DEV=1 sa sla check members/foldingrange/src/foldingrange.sla
SA_PLUGIN_DEV=1 sa sla check members/codelens/src/codelens.sla
SA_PLUGIN_DEV=1 sa sla check members/inlayhints/src/inlayhints.sla
SA_PLUGIN_DEV=1 sa sla check members/semantictokens/src/semantictokens.sla
SA_PLUGIN_DEV=1 sa sla check members/rename/src/rename.sla
SA_PLUGIN_DEV=1 sa sla check members/execute/src/cli.sla
SA_PLUGIN_DEV=1 sa sla check members/compiler/src/compiler.sla
SA_PLUGIN_DEV=1 sa sla check members/protocol/src/lsp_protocol.sla
SA_PLUGIN_DEV=1 sa sla check members/ls/src/ls.sla
SA_PLUGIN_DEV=1 sa sla check members/documenthighlights/src/documenthighlights.sla
SA_PLUGIN_DEV=1 sa sla check members/ls/src/callhierarchy.sla
SA_PLUGIN_DEV=1 sa sla check members/navigation/src/navigation.sla
SA_PLUGIN_DEV=1 sa sla check members/signaturehelp/src/signaturehelp.sla
SA_PLUGIN_DEV=1 sa sla check members/hover/src/hover.sla
SA_PLUGIN_DEV=1 sa sla check members/autoinsert/src/autoinsert.sla
SA_PLUGIN_DEV=1 sa sla check members/modulespecifiers/src/modulespecifiers.sla
SA_PLUGIN_DEV=1 sa sla test tests/test_modulespecifiers_contract.sla
SA_PLUGIN_DEV=1 sa sla test tests/test_modulespecifiers_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla test tests/test_cli_contract.sla --test-backend sa
SA_PLUGIN_DEV=1 sa sla check members/tspath/src/path.sla
SA_PLUGIN_DEV=1 sa sla check members/module/src/resolver.sla
SA_PLUGIN_DEV=1 sa sla test tests/test_tspath_contract.sla --test-backend sa
```

Resolved compiler-side execute blockers: `/home/vscode/projects/sa_plugins/sa_plugin_sla/docs/sab_large_execute_unknown_register_issue_cn.md` and `/home/vscode/projects/sa_plugins/sa_plugin_sla/docs/execute_extra_parse_tsconfig_useaftermove_issue_cn.md` are now marked fixed/rechecked upstream. Current execute SA backend gates are passing; do not keep treating execute_extra as blocked.

Resolved compiler cleanup issue: direct contract calls to `selection_ranges_for_positions` previously triggered `MemoryLeak` under `--test-backend sa`; `/home/vscode/projects/sa_plugins/sa_plugin_sla/docs/selection_ranges_for_positions_memoryleak_issue_cn.md` now marks this fixed and rechecked. The downstream direct zero-position and multi-position helper regression has been restored in `tests/test_selectionrange_contract.sla`, which now passes with 5 tests under `--test-backend sa`.

Resolved compiler cleanup issue: direct contract calls that combine `parse_tokens_tsx(...)` and `linked_editing_for_position(...)` previously triggered `MemoryLeak`; `/home/vscode/projects/sa_plugins/sa_plugin_sla/docs/linked_editing_direct_tsx_memoryleak_issue_cn.md` now marks this fixed and rechecked. The downstream direct TSX helper regression has been restored in `tests/test_linkedediting_contract.sla`, which now passes with 6 tests under `--test-backend sa`.

Resolved compiler cleanup issue: direct `document_symbol_protocol_summary(...)` probes previously triggered macro receiver-temp cleanup leaks; `/home/vscode/projects/sa_plugins/sa_plugin_sla/docs/document_symbol_protocol_summary_memoryleak_issue_cn.md` now marks this fixed and rechecked. The downstream direct flat/hierarchical protocol summary regression has been restored in `tests/test_documentsymbols_contract.sla`, which now passes with 10 tests under `--test-backend sa`.

Resolved compiler cleanup issue: direct module-specifier ptr/len scanner and struct-return helper probes previously triggered cleanup leaks; `/home/vscode/projects/sa_plugins/sa_plugin_sla/docs/module_specifier_subpath_match_memoryleak_issue_cn.md` now marks the current direct helper surface fixed/rechecked. The downstream path scanner, local-choice, and node_modules info regressions have been restored in `tests/test_modulespecifiers_contract.sla`, which now passes with 24 tests under `--test-backend sa`.

Resolved compiler cleanup issue: direct `ls_on_auto_insert(...)` assertions inside the large `tests/test_ls_contract.sla --test-backend sa` aggregate previously triggered `RegisterRedefinition` in `scanner_next_token`. The compiler-side root cause is fixed, the aggregate assertion has been restored, and `tests/test_ls_contract.sla --test-backend sa` now passes with 63 tests. The final downstream gate is recorded in `/home/vscode/projects/sa_plugins/sa_plugin_sla/docs/ls_autoinsert_aggregate_scanner_register_redefinition_issue_cn.md`.

Resolved downstream module aggregate blocker: `tests/test_module_contract.sla --test-backend sa` no longer trips the package-json import-graph `UseAfterMove` after `sla_tsgo` switched package-json exports/imports key reuse and module FS probes to ownership-safe copied buffers. The compiler-side issue remains documented at `/home/vscode/projects/sa_plugins/sa_plugin_sla/docs/package_json_exports_subpath_key_ptr_useaftermove_issue_cn.md`, but this repo's module gate is restored and now passes with 19 tests.

SA fallback note: use `--test-backend sa` for focused LS/protocol validation while SAB is under active development. The latest focused validation used `tests/test_tspath_contract.sla --test-backend sa` (15), `tests/test_packagejson_contract.sla --test-backend sa` (22), `tests/test_module_contract.sla --test-backend sa` (19), `tests/test_parser_contract.sla --test-backend sa` (203), `tests/test_compiler_contract.sla --test-backend sa` (41), `tests/test_ls_contract.sla --test-backend sa` (66), `tests/test_format_contract.sla --test-backend sa` (7), `tests/test_protocol_contract.sla --test-backend sa` (45), `tests/test_documenthighlights_contract.sla --test-backend sa` (6), `tests/test_navigation_contract.sla --test-backend sa` (11), `tests/test_documentsymbols_contract.sla --test-backend sa` (10), `tests/test_modulespecifiers_contract.sla --test-backend sa` (152), `tests/test_execute_contract.sla --test-backend sa` (49), `tests/test_execute_extra_contract.sla --test-backend sa` (23), `tests/test_cli_contract.sla --test-backend sa` (8), `tests/test_autoinsert_contract.sla --test-backend sa` (6), `tests/test_hover_contract.sla --test-backend sa` (6), `tests/test_signaturehelp_contract.sla --test-backend sa` (6), `tests/test_rename_contract.sla --test-backend sa` (6), `tests/test_semantictokens_contract.sla --test-backend sa` (6), `tests/test_inlayhints_contract.sla --test-backend sa` (6), `tests/test_codelens_contract.sla --test-backend sa` (6), `tests/test_foldingrange_contract.sla --test-backend sa` (6), `tests/test_selectionrange_contract.sla --test-backend sa` (5), and `tests/test_linkedediting_contract.sla --test-backend sa` (6).

## Next Candidate Work

1. Program/project state: thread constructor-filled `ProgramProcessedFilesRetained` resolver/package-json state through project snapshots/session so project-owned Programs preserve resolved module caches across LS access.
2. Completion resolve: once retained completion item data, checker symbols, string-literal contexts, and auto-import fixes are available, replace the current summary counts with exact `ResolveCompletionItem` behavior from upstream `internal/ls/completions.go`.
3. Document symbols: improve symbol-kind/detail summaries when parser exposes richer declaration/member data.
4. Multi-document highlights and VS references: once retained source files, cross-project orchestration, and checker reference entries are available, replace the current summary counts with exact `ProvideMultiDocumentHighlights` and `ProvideVSReferences` behavior from upstream `documenthighlights.go` / `findallreferences.go`.
5. Selection ranges: once retained AST spans are available, replace parse-count range summaries with real smart-selection parent chains matching `internal/ls/selectionranges.go` more closely.
6. Linked editing: once retained JSX AST spans are available, replace parse-count linked range summaries with exact opening/closing tag and fragment ranges matching `internal/ls/linkedediting.go` more closely.
7. Folding ranges: once retained source spans/comments are available, replace parse-count folding summaries with exact node/comment/region ranges matching `internal/ls/folding.go` more closely.
8. CodeLens: once retained AST symbols and reference/implementation providers are available, replace parse-count summaries with exact `ProvideCodeLenses`/`ResolveCodeLens` behavior from `internal/ls/codelens.go`.
9. Inlay hints: once retained AST spans and checker type nodes are available, replace parse-count summaries with exact `ProvideInlayHint` behavior from `internal/ls/inlay_hints.go`.
10. Semantic tokens: once retained AST symbols and checker classification are available, replace parse-count summaries with exact `collectSemanticTokensInRange` and relative five-integer encoding from `internal/ls/semantictokens.go`.
11. Rename: once retained AST symbols, import specifier nodes, and file rename path edits are available, replace parse-count summaries with exact `GetRenameInfo`, `ProvideRename`, and `GetEditsForFileRename` behavior from `internal/ls/rename.go` and `internal/ls/file_rename.go`.
12. Module specifiers: pause additional summary expansion. Next work should introduce the Go-shaped `ModuleSpecifierGenerationHost`, `ModuleSpecifierOptions`, `ModuleSpecifierPreferences`, package-json cache/resolver interactions, and retained candidate lists before filling remaining exports/imports/path visibility gaps.
13. Navigation/search: replace parse-count summaries with real symbol spans once parser/binder expose retained declaration metadata.
14. Signature help: once retained AST/checker call-expression and overload metadata are available, replace count summaries with exact `ProvideSignatureHelp` behavior from `internal/ls/signaturehelp.go`.
15. Hover: once retained AST/checker symbol, declaration, JSDoc, and node-range metadata are available, replace count summaries with exact `ProvideHover` quick-info/documentation/range behavior from `internal/ls/hover.go`.
16. VS onAutoInsert: once retained JSX AST spans are available, replace summary inputs with exact `ProvideOnAutoInsert` closing-tag/fragment detection and snippet escaping from `internal/ls/autoinsert.go`.
17. Formatting: once retained source ranges and token positions are available, replace summary spans with exact `ProvideFormatDocument`, `ProvideFormatDocumentRange`, and `ProvideFormatDocumentOnType` behavior from upstream LSP/formatting.
18. Architecture consolidation: fold feature-specific LS scaffolding back toward the upstream `internal/ls` ownership model once the retained state path exists, preserving tests as regression pressure rather than completion markers.
19. Compiler issue follow-up: keep periodically checking `sa_plugin_sla/docs/` for newly fixed compiler cleanup issues; execute_extra, autoinsert LS aggregate, document-symbol, selection-range, linked-editing, and module-specifier direct gates no longer need to stay out of the passing surface for their old cleanup issues.
