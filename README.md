# sla_tsgo

Sla rewrite of `typescript-go` (microsoft/typescript-go).

## Architecture Status

The upstream Go implementation is the semantic and architectural baseline. Current LS and module-specifier `*Summary` helpers are scaffolding for regression pressure, not final parity claims. Ongoing work should first restore the Go-shaped retained state path (`compiler.Program`, `project` snapshots/session, checker services, module resolver, package-json cache, and `ls.LanguageService`) before expanding count-only feature facades.

## Structure

SLA workspace with 42 member packages:

```
sa.mod                               # workspace root
members/
  core/       src/compat.sla         # command/mode constants
              src/runtime_layout.sla # readiness tracking
  protocol/   src/api_protocol.sla   # API surface (80 methods, dual transport)
              src/lsp_protocol.sla   # LSP surface (stdio, features)
  platform/   src/json.sla           # JSON handle types and constants
              src/json_helpers.sa    # SA-ASM single-output JSON wrappers
              src/fs_helpers.sa      # SA-ASM single-output FS wrappers
              src/ptr_helpers.sa     # Pointer byte-access helpers
  syntax/     src/tsconfig.sla       # tsconfig.json parsing (FS + JSON)
              src/discovery.sla      # file discovery
  project/    src/session.sla        # session state + tsconfig integration
  execute/    src/cli.sla            # CLI arg parsing + execution dispatch
  ast/        src/kinds.sla          # TypeScript AST node kinds (~150 constants)
              src/scanner.sla        # TypeScript lexer/tokenizer
  cli/        src/main.sla           # entry point (default member)
  callhierarchy/ src/callhierarchy.sla # call hierarchy LS summaries
  navigation/ src/navigation.sla     # definition/reference/workspace symbol summaries
  selectionrange/ src/selectionrange.sla # selection range LS summaries
  linkedediting/ src/linkedediting.sla # linked editing range LS summaries
  foldingrange/ src/foldingrange.sla # folding range LS summaries
  codelens/ src/codelens.sla       # CodeLens LS summaries
  inlayhints/ src/inlayhints.sla   # inlay hint LS summaries
  semantictokens/ src/semantictokens.sla # semantic tokens LS summaries
  rename/ src/rename.sla           # rename and prepareRename LS summaries
  signaturehelp/ src/signaturehelp.sla # signature help LS summaries
  hover/ src/hover.sla             # hover LS summaries
  autoinsert/ src/autoinsert.sla   # VS onAutoInsert LS summaries
tests/                                # 68 contract test files, 1325 tests
```

## Build & Test

Use the SLA plugin in dev mode:

```sh
SA_PLUGIN_DEV=1 sa sla help
SA_PLUGIN_DEV=1 sa sla test tests/test_ls_contract.sla
SA_PLUGIN_DEV=1 sa sla build-workspace
```

Run targeted tests for changed packages. Avoid unbounded full-suite loops.

## Platform Layer

JSON, FS, and pointer operations use `sa_std` via single-output SA-ASM wrapper macros.
Multi-output macros from sa_std cause `RegisterRedefinition` when called from Sla (because `let`
initializes the register, then the macro tries to reassign). The wrapper macros use independent
`stack_alloc` registers for intermediate results.

## Scanner

The scanner tokenizes TypeScript source text into tokens using the AST kind constants.
It handles: identifiers, numeric/string literals, punctuation, multi-character operators
(`===`, `!==`, `=>`, `&&`, `||`, `++`, `--`, `**`, `?.`, `??`, `...`, etc.), and whitespace skipping.

## Test Summary (1325 tests)

- test_core_contract: 5 (runtime layout + command compatibility)

- test_cli_contract: 8 (CLI dispatch, startup report)
- test_format_contract: 7 (format defaults and span helpers)
- test_documenthighlights_contract: 6 (highlight dispatch, multi-file grouping, and filesToSearch fallback helpers)
- test_documentsymbols_contract: 10 (document symbol summaries, direct protocol response shaping, and upstream LSP SymbolKind mapping)
- test_selectionrange_contract: 5 (selection range summaries, direct multi-position helper coverage, and position/error handling)
- test_linkedediting_contract: 6 (linked editing range summaries, direct TSX parse helper coverage, and JSX tag matching shape)
- test_foldingrange_contract: 6 (folding range summaries and folding-kind/capability counts)
- test_codelens_contract: 6 (CodeLens references/implementations summaries and resolve command counts)
- test_inlayhints_contract: 6 (inlay hint preference gating and type/parameter/value hint shape)
- test_semantictokens_contract: 6 (semantic token legend and full/range five-tuple data summaries)
- test_rename_contract: 6 (prepareRename, symbol rename, and file rename summary shapes)
- test_signaturehelp_contract: 6 (signature help trigger/retrigger, label/documentation, and active-parameter summaries)
- test_hover_contract: 6 (hover markup/documentation/range, verbosity, truncation, and error summaries)
- test_autoinsert_contract: 6 (VS onAutoInsert trigger, snippet edit, closing tag/fragment, and error summaries)
- test_protocol_contract: 45 (API/LSP surface invariants, including completion resolve, VS references, multi-document highlights, call hierarchy, references, formatting family, selection range, linked editing, folding range, CodeLens, inlay hints, semantic tokens, definition-family, rename prepare, workspace willRenameFiles, signature help, hover, VS onAutoInsert, and workspace symbol resolve capabilities)
- test_tsconfig_contract: 19 (tsconfig result shapes, option extraction, on-disk parsing, and one-level extends coverage; child extends merge passes with the fixed local SLA compiler CLI; the default installed `sa` command is still stale for this compiler fix)
- test_session_contract: 24 (session state, project open, file-path helpers, TSX parsing, and multi-file fixture splitting)
- test_sourcemap_contract: 8 (mapping state, VLQ, reset helpers)
- test_transformer_contract: 14 (visitor state and transform pipeline helpers)
- test_compiler_contract: 37 (compile phases, declaration emit, Go-shaped ProgramOptions/Program shell, retained multi-source-file lookup, ToPath-style normalized source lookup including URL/UNC/file-URL roots, retained processedFiles resolved module/type-resolution/package-json cache hooks, real resolver-backed module/package-json cache entrypoints, constructor-time import resolution into retained caches, and program pipeline helpers)
- test_compiler_checker_pool_api_contract: 1 (Program checker pool API checker stable identity across release)
- test_compiler_checker_pool_discard_contract: 1 (Program checker pool discard preserves API checker)
- test_compiler_checker_pool_cancel_contract: 1 (Program checker pool canceled API checker rebuild)
- test_compiler_checker_pool_diagnostics_contract: 1 (Program checker pool diagnostics checker dedicated slot and idle cleanup scheduling)
- test_compiler_checker_pool_query_contract: 1 (Program checker pool query checker file affinity reuse)
- test_compiler_checker_pool_idle_contract: 1 (Program checker pool idle cleanup keeps API checker separate)
- test_compiler_checker_pool_global_diagnostics_contract: 1 (Program checker pool global diagnostics merge and take-new flag)
- test_compiler_checker_pool_canceled_global_diagnostics_contract: 1 (Program checker pool canceled checker skips global diagnostics merge)
- test_project_contract: 69 (project-owned Program construction from session state, session-owned current snapshot retention/update/ref/adoption, Go-aligned `ResourceRequest` shell and `Session.getSnapshot` branch priority, pending file changes, DidOpen immediate snapshot update and scheduled-update cancellation, DidChange flush on language-service preparation and diagnostics-refresh cancellation, DidSave pending queueing and idle-clean scheduling, DidClose scheduled snapshot update/run behavior, watched-file pending summaries and diagnostics-refresh/idle-clean scheduling, idle clean disk-cache snapshot updates, performance telemetry start/stop/send measurements, project-info telemetry collection and once-per-project send state, inferred-project compiler-options snapshot updates, requested missing/dirty project snapshot updates, project/project-tree/auto-import/configured-document request reasons, Go-shaped `Session.GetProjectsForFile`, `Session.GetLanguageServiceAndProjectsForFile`, `Session.GetLanguageServicesForDocuments`, `Session.GetLanguageServiceForProjectWithFile`, `Session.GetCurrentLanguageServiceWithAutoImports`, request-level `Session.GetLanguageServiceWithAutoImports(baseSnapshot, ...)`, `Session.WithLanguageServiceAndSnapshot`, `Session.WithSnapshotLoadingProjectTree`, `Session.adoptSnapshotChange`, and `Session.updateSnapshotRef` preparation/query APIs, dirty default-project marking/clearing, immutable snapshot clone parent/reason tracking, ProjectCollection default/configured/inferred project selection, `GetProjectByPath` and `Projects` ordering, containing-project enumeration, Session.GetLanguageService-shaped snapshot routing, LanguageService creation from snapshot, and retained import-resolution cache preservation)
- test_project_background_update_contract: 1 (updateSnapshot background work enqueue summary)
- test_project_background_warm_contract: 1 (pending-change warm auto-import cache request summary)
- test_project_background_wait_contract: 1 (WaitForBackgroundTasks draining and idle-clean cancellation)
- test_project_collection_default_cache_contract: 1 (ProjectCollection fileDefaultProjects default-project cache)
- test_project_collection_open_contract: 1 (ProjectCollection open configured projects cache)
- test_project_config_registry_contract: 1 (ConfigFileRegistry config file name and custom config cache)
- test_project_snapshot_config_registry_contract: 1 (Snapshot/ProjectCollection retained ConfigFileRegistry)
- test_project_api_open_contract: 1 (Session APIOpenProject request, pending flush, and retained apiOpenedProjects state)
- test_project_api_update_contract: 1 (Session APIUpdateWithFileChanges refresh of retained API-opened projects)
- test_emitter_contract: 78 (emit context/result/output-path helpers plus declaration text skeletons covering interfaces, aliases, enums, ambient declarations, classes including empty-setter recovery, overloads, namespaces, function/object expandos, recursive initializer, object-method generic signatures including multiple type parameters, ordinary and const-generic identity-call inference with private helper pruning, string-named property inference, shorthand-property inference, contextual `as const satisfies` tuple output, multi-declarator inference, primitive const literal declaration output, `as const` readonly literal output, destructured variable leaf declaration emit, prior literal destructuring, complete named-import statement preservation, retained-dependency `as const` object spread lookup, and qualified-name import-type rewrite for retained dependency values)
- test_emitter_js_text_contract: 25 (JS text skeleton output for type annotation and type-only erasure, overloads, classes, enums, assertions including `as const satisfies`, decorators, namespaces/modules, imports/exports, parameter properties, abstract members, auto accessors, ternaries, TSX preservation, and exported destructuring runtime leaf rewrites)
- test_compile_ts_to_js_text_contract: 70 (Program-backed JS and declaration text flows for real TS snippets, including declarations/classes/enums/overloads/namespaces, class setter recovery, type-only and CommonJS import/export forms, decorators/assertions/TSX including full compact declaration matching for upstream const-generic and ordinary generic identity fixtures, expandos, recursive object/array, complete upstream generic object-method fixtures including multiple type parameters, string-named and shorthand-property inference, per-declarator inference, primitive const literal output, `as const` readonly literal output, destructured variable leaf emit, prior literal destructuring, exported destructuring runtime leaf rewrites, retained two-file const object spread declaration lookup, full `declarationEmitQualifiedName` three-file output skeleton, module resolution, and source-map text)
- test_program_emit_text_contract: 1 (Program-backed JS emit text)
- test_emitter_write_capture_contract: 1 (emit write-capture text/file-name ownership)
- test_ls_contract: 66 (language service facade helpers, including retained Program-backed LanguageService shell and active-file lookup across multiple retained source files/current-directory normalized relative names, completion resolve, multi-document highlight, VS references, VS onAutoInsert summaries, document-symbol capability shaping, selection range summaries, linked editing ranges, folding ranges, CodeLens, inlay hints, semantic tokens, definition-family navigation, rename, willRenameFiles, signature help, hover, and formatting family helpers)
- test_callhierarchy_contract: 7 (call hierarchy prepare/incoming/outgoing summaries)
- test_navigation_contract: 11 (definition/type-definition/source-definition/implementation/reference/VS-reference/workspace symbol summaries)
- test_codeactions_contract: 6 (code action helpers)
- test_execute_contract: 49 (execution dispatch + length-aware CLI arg parsing)
- test_execute_extra_contract: 23 (execute helper regressions and workspace-symbol/references/VS-references/formatting-family/selection-range/linked-editing/folding/CodeLens/inlay-hint/semantic-token/definition-family/rename/willRenameFiles/signature-help/hover/VS-onAutoInsert dispatch)
- test_module_contract: 19 (module resolver helpers, real node_modules/package.json exports/types lookup, ancestor walking, containing-directory relative resolution, and package.json imports hash specifiers)
- test_tspath_contract: 15 (path separators, dynamic/absolute paths, UNC/URL/untitled/local-file-URL roots, extension suffix classification, and ToPath-style normalization/canonicalization helpers)
- test_modulespecifiers_contract: 152 (specifier preference, relative preference summary, ending preference inference, allowed-ending ordering and TS-extension preference, rootDirs relative summaries, file-name enumeration with symlink/ignored-path ordering, non-JS declaration real-filename summaries, auto-import ranking and fix sorting, direct path/local-choice/node_modules helpers, package exports/imports entry/target/path matching, package-json imports entry routing, exports/imports value-type dispatch, resolution-order, array/object conditional traversal, package-json directory attempt and loop summaries, paths/baseUrl candidate generation summaries, local options and external boundary summaries, single-path and two-path candidate generation summaries, local bucket aggregation, node_modules path parts, entrypoint endings, @types package-name conversion, redirect/global-cache accessibility)
- test_packagejson_contract: 22 (package.json metadata helpers, real field parsing, exports root/subpath patterns, imports exact/wildcard entries, and path parsing)
- test_parser_contract: 204 (parser statements/expressions/declarations, real fixture regressions including no-semicolon function overload signatures, JSX/TSX cases, and import specifier scanning)
- test_json_contract: 10 (JSON parse, object/array traversal, iteration, nested access)
- test_discovery_contract: 3 (file existence checks, candidate search)
- test_scanner_contract: 15 (identifier, number, string, punctuation, operators, multi-token, EOF)
