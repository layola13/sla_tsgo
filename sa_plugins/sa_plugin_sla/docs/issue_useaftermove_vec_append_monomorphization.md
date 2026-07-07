# Issue: spurious `UseAfterMove` (trap 1009) on `dst_vec` in `sa_vec_append` monomorphization

- **Component**: SLA compiler — codegen / move-analysis (`.sla` → `.sa`/`.sab` lowering)
- **Compiler version observed**: `sa 0.0.3.3`
- **Severity**: High — blocks compilation of an entire module graph, not just the offending function
- **Status**: FIXED (verified on `sa 0.0.3.3` after the compiler patch — see "Verification after fix")
- **Date reported**: 2026-06-27

## Summary

Adding a new `.sla` function that (transitively) calls into the JSON standard
library — which internally uses the `VEC_APPEND` / `sa_vec_append` machinery —
caused the compiler to abort with a `UseAfterMove` error on the stdlib register
`dst_vec`. The error did **not** point at any user source line: it surfaced
deep inside the monomorphized expansion of `std/alloc/vec.sa`'s
`sa_vec_append`.

Crucially, the failure was **transitive and retroactive**: once the new
function existed in `members/packagejson/src/packagejson.sla`, *every* test
module that imported that file (directly or indirectly) failed to compile —
including `tests/test_packagejson_contract.sla`, which had compiled and passed
16 tests minutes earlier with no change to its own source.

## Error output

```
error[UseAfterMove]: moved value is no longer usable
  register: dst_vec
  state: expected Consumed, actual Consumed
{"trap":"UseAfterMove","trap_code":1009,
 "file":".sla-cache/sab/test_packagejson_contract-<hash>.sab",
 "line":742,"source_line":10224,
 "register":"dst_vec",
 "expected_mask":8,"actual_mask":8,
 "expected_mask_name":"Consumed","actual_mask_name":"Consumed",
 "function":null,"is_ffi_wrapper":false,
 "message":"moved value is no longer usable"}
```

Notable fields:
- `register: dst_vec` — the destination vector register inside `sa_vec_append`.
- `expected_mask_name == actual_mask_name == "Consumed"` — the analysis
  *expected* the value to be Consumed and it *was* Consumed, yet still raised
  UseAfterMove. The expected and actual states agree, which is itself a signal
  that the check is misfiring rather than catching a genuine move violation.
- `function: null`, `source_line: 10224` — the location is in generated `.sa`,
  not user code; there is no user-level move of any vector.

## Origin in the standard library

The implicated code is `std/alloc/vec.sa`:

```
@export sa_vec_append(^dst_vec: ptr, &src_vec: ptr, elem_size: u64) -> ^ptr:
L_ENTRY:
    src_slice = alloc Slice_SIZE
    src_ptr = load src_vec+Vec_ptr as ptr
    src_len = load src_vec+Vec_len as u64
    EXPAND SLICE_NEW src_slice, src_ptr, src_len
    dst_vec = call @sa_vec_extend_from_slice(^dst_vec, &src_slice, elem_size)
    store src_vec+Vec_len, 0 as u64
    !src_slice
    ...
    return dst_vec
```

`dst_vec` is taken by `^` (mutable borrow / in-out pointer), reassigned from the
return of `sa_vec_extend_from_slice`, then returned. The move-checker flags this
reassignment-through-`^`-parameter as a use-after-move under a specific
monomorphization, even though the data flow is sound.

Exposed via `std/vec.sa`:

```
[MACRO] VEC_APPEND %dst_vec_reg, %src_vec_reg, %elem_size
    %dst_vec_reg = call @sa_vec_append(^%dst_vec_reg, &%src_vec_reg, %elem_size)
[END_MACRO]
```

## Reproduction

1. Start from a module that imports the JSON stdlib and compiles cleanly
   (e.g. `members/packagejson/src/packagejson.sla`, which uses
   `sa_std/encoding/json.sa` via `members/platform/src/json_helpers.sa`).
2. Add a new function that performs additional JSON object/string traversal,
   e.g.:

   ```
   fn package_json_exports_entry_from_text(data: ptr, data_len: int) -> PackageJsonTypesEntry {
       let root = JSON_PARSE(data, data_len);
       if JSON_KIND(root) != PKG_JSON_KIND_OBJECT { ... };
       let exp = SLA_JSON_OBJECT_GET(root, STR_PTR("exports"), STR_LEN("exports"));
       // nested SLA_JSON_OBJECT_GET on the "." subpath and "types"/"import"/"default" keys
       ...
   }
   ```
3. Compile **any** test that imports this module:
   `SA_PLUGIN_DEV=1 sa sla test tests/test_packagejson_contract.sla`.
4. Observe the `UseAfterMove` abort above. Removing the new function (or
   truncating the file before it) makes the module compile again — which is why
   it presents as "adding a leaf function breaks unrelated, previously-passing
   modules."

The trigger is the *additional monomorphization* of the `sa_vec_append` path
pulled in by the new JSON traversal — not anything in the user function's own
move semantics. The user code never moves or reuses a vector.

## Impact

- A purely additive, well-formed function broke the build of every dependent
  module. This is especially confusing because the error blames generated
  stdlib code with `function: null` and no user source line, and because
  modules that did not change started failing.
- Worked around temporarily by reverting the resolver wiring, but the real fix
  had to be in the compiler since the user code was correct.

## Verification after fix

After the compiler patch (still reporting `sa 0.0.3.3`):

```
$ rm -rf .sla-cache
$ SA_PLUGIN_DEV=1 sa sla test tests/test_packagejson_contract.sla
test result: ok. 16 passed; 0 failed; 0 skipped
```

The `exports` parser and its wiring into `members/module/src/resolver.sla`
(node_modules lookup: `exports` root → `types` → `index.{d.ts,ts,tsx,js}`) now
compile and pass. Full committed suite: 810 passed, 0 failed.

## Suggested regression test for the compiler

A minimal compiler-level regression: a generic/monomorphized function that
takes a `^vec` parameter, reassigns it from a call returning `^ptr`, and
returns it — instantiated from two distinct call sites in the same module —
should not raise `UseAfterMove` when the `expected` and `actual` move-masks are
identical (`Consumed`/`Consumed`).
