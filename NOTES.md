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

## Stage 1

- **A failing function is not a `Result`.** `if s.split_once("//") is .Ok(p)` is refused with
  `unhandled_failure`. Use `?`, `??`, `catch`, or `try f()`. We used `split("//")[0]`.
- **String slices stay borrowed inside a value.** `out.push(.Word(line[i..end]))` is refused with
  `view_escapes`; `line[i..end].clone()` works.
- **`std.text.Char` has no `Show`**, so it can't go in `"${...}"`. Workaround: `push_byte` into a `str`.
- **Tests can't call `main`** (`service_wiring`). `main` only calls `run_command(args)`, and tests
  call that.
- **There is no `std.sys.Fs.Live` layer.** `provide { std.sys.Host }` gives a test the real files.
- `@derive(cli.Command)` on an enum gives subcommands, `--help` and exit code 2 with no dependency.
- The lexer is hand-written: the syntax is small, and this keeps the package free of dependencies.
- Property tests run in Blood's VM. 1,000 seeds of our four take 20 to 30 seconds per group.

## Web page (Stage 4, built early)

- **No mutable globals**, so exports can't remember the CPU. The page owns a 264-byte state buffer
  and passes it to every call.
- `[u8]` parameters become a pointer and a length in JavaScript. `blood_alloc` and `blood_free` are
  exported for the buffers. Call `__wasm_call_ctors()` once first.
- The package's `main` needs files and output, but a `cdylib` build still has no imports: only what
  the exports reach is linked.
- Views of `memory.buffer` go stale when memory grows, so `web/cpu.js` makes a new one per use.
