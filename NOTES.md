# Blood notes

A log of Blood quirks, missing features and workarounds. Only things seen by running them.

## Setup (2026-12-30)

- Toolchain: Blood 0.0.28, Linux x86-64, Clang 18.
- `install.sh` finds the latest version through `github.com/.../releases/latest`, then the GitHub
  API. Both failed behind our proxy. Workaround: `sh install.sh --version 0.0.28`.
- `blood-lang.org` was blocked too. We used `tools/install/install.sh` and the docs from the repo.

## Quirks

- **`blood check` can pass a package that `blood test` refuses.** With an `@export("name")` function
  and no `ffi: Ffi { symbols: ["name"] }` in `package.blood`, `check` printed `ok`, while `test`
  refused every native test and `run` stopped with an error. Run both before a commit.

## Confirmed working in a throwaway project

- `u8.wrapping_add`, `.to_u64()`, tuples.
- Property tests: `test "..." (seed: u64, mut t: std.Tape)` runs 8 seeds by default.
- `std.sys.MemFs` for file tests with no disk.
- `--target wasm32-unknown-unknown --emit cdylib`: a 4 KB module with no imports, called from Node.
