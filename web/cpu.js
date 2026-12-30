// The WebAssembly module, wrapped as a CPU. web/wasm.blood describes the state buffer.
const STATE = 264, LINES = 512, OUT = 64 * 1024;
const REGS = 256, PC = 260, Z = 261, C = 262, STATUS = 263;

export class Cpu {
  constructor(instance) {
    this.wasm = instance.exports;
    this.wasm.__wasm_call_ctors();
    this.state = this.#alloc(STATE);
    this.lines = this.#alloc(LINES);
    this.out = this.#alloc(OUT);
    this.#bytes(this.state, STATE).fill(0);
    this.#bytes(this.lines, LINES).fill(0);
  }

  // Returns { hex } or { faults: [{ line, message }] }. Success also resets the CPU.
  assemble(text) {
    const source = new TextEncoder().encode(text);
    const at = source.length ? this.#alloc(source.length) : 0;
    if (at) this.#bytes(at, source.length).set(source);
    const n = this.wasm.cpu_assemble(at, source.length, this.state, STATE, this.lines, LINES, this.out, OUT);
    if (at) this.wasm.blood_free(at, source.length);
    const result = this.#text(Math.abs(n));
    if (n >= 0) return { hex: result };
    return {
      faults: result.split("\n").map((row) => {
        const colon = row.indexOf(": ");
        return { line: Number(row.slice(0, colon)), message: row.slice(colon + 2) };
      }),
    };
  }

  // Runs up to `count` instructions and returns how many ran.
  run(count) { return this.wasm.cpu_run(this.state, STATE, count) >>> 0; }

  // The instruction at PC, as assembly.
  describe() { return this.#text(this.wasm.cpu_describe(this.state, STATE, this.out, OUT) >>> 0); }

  // A copy of the state.
  read() {
    const s = this.#bytes(this.state, STATE).slice();
    return {
      mem: s.subarray(0, REGS), regs: s.subarray(REGS, PC), pc: s[PC], z: s[Z], c: s[C],
      status: ["running", "halted", "illegal"][s[STATUS]],
    };
  }

  // The source line that set the byte at `address`, or 0.
  lineAt(address) {
    const b = this.#bytes(this.lines, LINES);
    return b[2 * address] | (b[2 * address + 1] << 8);
  }

  #alloc(size) {
    const at = this.wasm.blood_alloc(size, 16) >>> 0;
    if (!at) throw new Error("out of memory");
    return at;
  }
  // Made fresh each time: a view goes stale when the module's memory grows.
  #bytes(at, size) { return new Uint8Array(this.wasm.memory.buffer, at, size); }
  #text(size) { return new TextDecoder().decode(this.#bytes(this.out, size)); }
}
