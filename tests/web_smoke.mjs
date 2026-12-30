// Runs the built WebAssembly module: `web/build.sh && node tests/web_smoke.mjs`.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Cpu } from "../web/cpu.js";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url));
const { instance } = await WebAssembly.instantiate(read("web/dist/cpu.wasm"));
const cpu = new Cpu(instance);

const finish = (name) => {
  assert.ok(cpu.assemble(read(`examples/${name}.asm`).toString()).hex, name);
  cpu.run(1000);
  const state = cpu.read();
  assert.equal(state.status, "halted", name);
  return state;
};
assert.equal(finish("add").mem[0x80], 42);
assert.equal(finish("countdown").regs[0], 0);
assert.deepEqual([...finish("fibonacci").mem.subarray(0x80, 0x8f)], [0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 0]);

assert.deepEqual(cpu.assemble("HALT\nFOO"), { faults: [{ line: 2, message: "unknown instruction `FOO`" }] });
assert.equal(cpu.assemble("").hex, "");
assert.equal(cpu.assemble("; é\nLDI R0, 1").hex, "10 01 // 00: LDI R0, 0x01\n");
assert.equal(cpu.describe(), "LDI R0, 0x01");
assert.equal(cpu.lineAt(0), 2);

// Many assemblies must not run out of memory or corrupt the buffers.
for (let i = 0; i < 5000; i++) assert.ok(cpu.assemble(`LDI R1, ${i % 256}\nHALT\n${";".repeat(i)}`).hex);
cpu.run(10);
assert.equal(cpu.read().regs[1], 4999 % 256);
console.log(`ok: web smoke test (${instance.exports.memory.buffer.byteLength >> 10} KiB of memory)`);
