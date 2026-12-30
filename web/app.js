import { Cpu } from "./cpu.js";

const $ = (id) => document.getElementById(id);
const hex = (n) => n.toString(16).toUpperCase().padStart(2, "0");
const LINE_HEIGHT = 21;
const FULL_SPEED_BATCH = 5000; // instructions per frame

let cpu;
let ready = false; // the loaded program matches the editor
let shown = null; // the state on screen, to highlight what changed
let steps = 0;
let timer = 0; // the pending animation frame while running
let badLines = new Set();
let loaded = { name: "", text: "" }; // the last example, to notice edits

// ---- Building the tables ----

const row = (parent, name, count) => {
  const tr = parent.insertRow();
  const th = document.createElement("th");
  th.scope = "row";
  th.textContent = name;
  tr.append(th);
  return Array.from({ length: count }, () => tr.insertCell());
};
const regCells = [0, 1, 2, 3].map((i) => row($("regs"), `R${i}`, 2));
const [[pcCell], [zCell], [cCell], [stepCell]] = ["PC", "Z", "C", "Steps"].map((n) => row($("control"), n, 1));

const head = $("mem").createTHead().insertRow();
head.append(document.createElement("td"));
for (let i = 0; i < 16; i++) {
  const th = document.createElement("th");
  th.scope = "col";
  th.textContent = i.toString(16).toUpperCase();
  head.append(th);
}
const body = $("mem").createTBody();
const memCells = Array.from({ length: 16 }, (_, r) => row(body, hex(r * 16), 16)).flat();

// ---- Drawing ----

function setCell(cell, text, changed) {
  if (cell.textContent !== text) cell.textContent = text;
  cell.classList.toggle("changed", changed);
}

function draw() {
  const now = cpu.read();
  const old = shown ?? now;
  now.regs.forEach((v, i) => {
    const changed = v !== old.regs[i];
    setCell(regCells[i][0], hex(v), changed);
    setCell(regCells[i][1], String(v), changed);
  });
  setCell(pcCell, hex(now.pc), false);
  setCell(zCell, String(now.z), now.z !== old.z);
  setCell(cCell, String(now.c), now.c !== old.c);
  setCell(stepCell, steps.toLocaleString("en"), false);
  now.mem.forEach((v, a) => {
    setCell(memCells[a], hex(v), v !== old.mem[a]);
    memCells[a].classList.toggle("zero", v === 0);
    memCells[a].classList.toggle("pc", ready && (a === now.pc || a === now.pc + 1));
  });
  shown = now;

  $("next").textContent = ready && now.status !== "halted" ? cpu.describe() : "–";
  const at = `0x${hex(now.pc)}`;
  const text = !ready ? "Not assembled"
    : now.status === "halted" ? `Halted at ${at}`
    : now.status === "illegal" ? `Illegal instruction at ${at}`
    : timer ? "Running" : steps ? "Paused" : "Ready";
  if ($("status").textContent !== text) $("status").textContent = text;
  $("status").classList.toggle("stopped", ready && now.status === "illegal");

  const stopped = ready && now.status !== "running";
  $("step").disabled = stopped || timer !== 0;
  $("run").disabled = stopped;
  $("run").textContent = timer ? "Pause" : "Run";
  $("download").disabled = !ready;
  placeMarker();
}

function placeMarker() {
  const line = ready ? cpu.lineAt(shown.pc) : 0;
  $("marker").hidden = line === 0;
  $("marker").style.transform = `translateY(${(line - 1) * LINE_HEIGHT - $("source").scrollTop}px)`;
  $("numbers").style.transform = `translateY(${-$("source").scrollTop}px)`;
}

function drawNumbers() {
  const count = $("source").value.split("\n").length;
  $("numbers").replaceChildren(...Array.from({ length: count }, (_, i) => {
    const div = document.createElement("div");
    div.textContent = i + 1;
    div.classList.toggle("bad", badLines.has(i + 1));
    return div;
  }));
}

function showFaults(faults) {
  badLines = new Set(faults.map((f) => f.line));
  $("faults").replaceChildren(...faults.map(({ line, message }) => {
    const button = document.createElement("button");
    button.textContent = `Line ${line}: ${message}`;
    button.onclick = () => selectLine(line);
    return button;
  }));
  drawNumbers();
}

function selectLine(line) {
  const rows = $("source").value.split("\n");
  const from = rows.slice(0, line - 1).reduce((n, r) => n + r.length + 1, 0);
  $("source").focus();
  $("source").setSelectionRange(from, from + rows[line - 1].length);
  $("source").scrollTop = Math.max(0, (line - 6) * LINE_HEIGHT);
}

// ---- Actions ----

// Also resets the CPU. Returns whether the program assembled.
function assemble() {
  pause();
  const result = cpu.assemble($("source").value);
  ready = !result.faults;
  showFaults(result.faults ?? []);
  $("hex").textContent = result.hex ?? "Fix the errors above, then assemble again.";
  steps = 0;
  shown = null;
  draw();
  return ready;
}

function step() {
  if (!ready && !assemble()) return;
  steps += cpu.run(1);
  draw();
}

function pause() {
  cancelAnimationFrame(timer);
  timer = 0;
}

function toggleRun() {
  if (timer) {
    pause();
    draw();
    return;
  }
  if (!ready && !assemble()) return;
  let last = performance.now();
  let owed = 1; // so the first instruction runs at once
  const frame = (now) => {
    const rate = Number($("speed").value);
    owed = rate ? Math.min(owed + Math.max(0, now - last) * rate / 1000, rate) : FULL_SPEED_BATCH;
    last = now;
    const count = Math.floor(owed);
    owed -= count;
    if (count) steps += cpu.run(count);
    timer = cpu.read().status === "running" ? requestAnimationFrame(frame) : 0;
    if (count) draw();
  };
  timer = requestAnimationFrame(frame);
  draw();
}

function edited() {
  pause();
  ready = false;
  showFaults([]);
  draw();
}

async function loadExample() {
  const name = $("example").value;
  if ($("source").value !== loaded.text && !confirm("Replace your program with this example?")) {
    $("example").value = loaded.name;
    return;
  }
  const response = await fetch(`examples/${name}.asm`);
  if (!response.ok) throw new Error(`examples/${name}.asm: ${response.status}`);
  const text = await response.text();
  if (name !== $("example").value) return; // another one was picked meanwhile
  $("source").value = text;
  loaded = { name, text: $("source").value };
  $("source").scrollTop = 0;
  assemble();
}

function download() {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([$("hex").textContent], { type: "text/plain" }));
  link.download = "program.hex";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

// ---- Start ----

function fail(error) {
  pause();
  $("status").textContent = `Something went wrong: ${error.message}. Reload the page to try again.`;
  $("status").classList.add("stopped");
}
addEventListener("error", (e) => fail(e.error ?? e));
addEventListener("unhandledrejection", (e) => fail(e.reason));

const { instance } = await WebAssembly.instantiateStreaming(fetch("cpu.wasm"));
cpu = new Cpu(instance);
$("assemble").onclick = assemble;
$("reset").onclick = assemble;
$("step").onclick = step;
$("run").onclick = toggleRun;
$("download").onclick = download;
$("example").onchange = loadExample;
$("source").oninput = edited;
$("source").onscroll = placeMarker;
$("source").onkeydown = (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    assemble();
  }
};
await loadExample();
