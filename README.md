# blood-cpu

A toolchain for a tiny 8-bit CPU, written in [Blood](https://github.com/anomalyco/blood). It
assembles a program, then runs the machine code. Later stages will run the same code on a
gate-level version of the CPU and compare the two.

```
program.asm -> assembler -> .hex -> ISA emulator                    (done)
                                 -> gate-level netlist simulator    (planned)
```

<!-- Demo GIF goes here; a screenshot stands in for now. -->
![The web page, paused partway through the Fibonacci program](docs/web.png)

The CPU has 13 instructions, 4 registers and 256 bytes of memory. [ISA.md](ISA.md) is the full
reference.

## Build

You need Blood 0.0.28 and Clang 16 or newer. See Blood's
[setup steps](https://github.com/anomalyco/blood#get-started).

```sh
blood build blood_cpu.main -o blood-cpu
```

## Use

```sh
./blood-cpu asm examples/fibonacci.asm        # writes examples/fibonacci.hex
./blood-cpu run examples/fibonacci.hex --mem  # runs it, then prints memory
./blood-cpu run examples/add.hex --step       # prints the state after each instruction
./blood-cpu dis examples/add.hex              # turns it back into assembly
```

`--step` output:

```
                          R0=00 R1=00 R2=00 R3=00  Z=0 C=0  PC=00  (reset)
00: LDI R0, 0x14          R0=14 R1=00 R2=00 R3=00  Z=0 C=0  PC=02
02: LDI R1, 0x16          R0=14 R1=16 R2=00 R3=00  Z=0 C=0  PC=04
04: ADD R0, R1            R0=2A R1=16 R2=00 R3=00  Z=0 C=0  PC=06
```

`run` stops after 100,000 instructions unless you pass `--max-steps`. The assembler reports every
faulty line:

```
bad.asm:2: unknown instruction `FOO`
bad.asm:3: label `x` is not defined
```

## Web page

The page runs the same assembler and emulator, compiled to WebAssembly: edit a program, assemble
it, then step or run it while watching registers and memory. Building it also needs `wasm-ld` (the
`lld` package).

```sh
web/build.sh
python3 -m http.server -d web/dist   # then open http://localhost:8000
```

Each push to `main` tests the project and publishes the page to GitHub Pages. This needs one setting
in the repository: **Settings > Pages > Source > GitHub Actions**.

## Test

```sh
blood check && blood lint && blood test
web/build.sh && node tests/web_smoke.mjs   # the WebAssembly module
blood test -k random --seeds 1000   # more random programs (about 30 seconds)
```

The property tests check that random programs run without crashing and that disassembling and
reassembling gives the same bytes.

## Layout

| Path | Contents |
|---|---|
| `main.blood` | The command line |
| `asm/` | Instruction set, lexer, assembler, and the `.hex` format |
| `emu/` | The emulator |
| `web/` | The web page and its WebAssembly interface |
| `examples/` | Add two numbers, a countdown loop, Fibonacci into memory |
| `tests/` | Unit, property and command-line tests |

`netlist/` and `sim/` arrive with their stages. [NOTES.md](NOTES.md) logs what we learned
about Blood.

## Why Blood

- Property tests are part of the language: a test takes a random tape, and failures shrink.
- One codebase builds a native tool and a small WebAssembly module (114 KB) for the web page.
- Integer overflow stops the program unless you ask for wrapping, so 8-bit wrap-around is always
  written on purpose.
- Functions declare the files and output they use, so the command-line tests run with no disk.

Blood is pre-alpha and changes between releases. This project is for learning.
