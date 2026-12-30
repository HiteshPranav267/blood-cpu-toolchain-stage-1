# blood-cpu ISA

Status: **approved** for Stage 1.

An 8-bit load/store CPU with 13 instructions. The same document is the
reference for the emulator (Stage 1) and the gate-level CPU (Stage 3), so every
case, including illegal opcodes and wrap-around, has one defined result.

## Machine state

| State | Size | At reset | Notes |
|---|---|---|---|
| `R0`–`R3` | 4 × 8 bits | 0 | General purpose; none is special |
| `PC` | 8 bits | 0 | Byte address. Bit 0 is always 0 |
| `Z` | 1 bit | 0 | Zero flag |
| `C` | 1 bit | 0 | Carry (ADD) or borrow (SUB) |
| Memory | 256 × 8 bits | program image, rest 0 | Code and data share it |

An instruction takes 2 bytes, so a program holds at most 128 instructions, less any data.

## Encoding

Every instruction is 16 bits, in one format:

```
 15    12 11  10 9    8 7              0
+--------+------+------+----------------+
| opcode |  rd  |  rs  |      imm8      |
+--------+------+------+----------------+
```

- The high byte (opcode, rd, rs) is stored first, at the even address; `imm8` follows it.
- Registers are encoded as `R0`=00, `R1`=01, `R2`=10, `R3`=11.
- The assembler writes 0 in fields an instruction doesn't use. The CPU ignores them.

## Instructions

`mem[x]` is a byte of memory. All arithmetic is modulo 256. `–` means the flag keeps its value.

| Opcode | Syntax | Operation | Z | C |
|---|---|---|---|---|
| `0x0` | `HALT` | Stop. `PC` stays on this instruction | – | – |
| `0x1` | `LDI Rd, imm8` | `Rd = imm8` | – | – |
| `0x2` | `LOAD Rd, [Rs+imm8]` | `Rd = mem[Rs + imm8]` | – | – |
| `0x3` | `STORE Rd, [Rs+imm8]` | `mem[Rs + imm8] = Rd` | – | – |
| `0x4` | `MOV Rd, Rs` | `Rd = Rs` | – | – |
| `0x5` | `ADD Rd, Rs` | `Rd = Rd + Rs` | result = 0 | 1 if the sum exceeds 255 |
| `0x6` | `SUB Rd, Rs` | `Rd = Rd - Rs` | result = 0 | 1 if `Rd < Rs` (a borrow) |
| `0x7` | `AND Rd, Rs` | `Rd = Rd & Rs` | result = 0 | 0 |
| `0x8` | `OR Rd, Rs` | `Rd = Rd \| Rs` | result = 0 | 0 |
| `0x9` | `XOR Rd, Rs` | `Rd = Rd ^ Rs` | result = 0 | 0 |
| `0xA` | `JMP addr` | `PC = addr` | – | – |
| `0xB` | `BEQ addr` | `if Z = 1 then PC = addr` | – | – |
| `0xC` | `BCS addr` | `if C = 1 then PC = addr` | – | – |
| `0xD`–`0xF` | reserved | Illegal instruction (see below) | – | – |

Fields each instruction uses:

| Instructions | rd | rs | imm8 |
|---|---|---|---|
| `HALT` | | | |
| `LDI` | destination | | value |
| `LOAD` | destination | base address | offset |
| `STORE` | **source data** | base address | offset |
| `MOV` | destination | source | |
| `ADD` `SUB` `AND` `OR` `XOR` | destination and left operand | right operand | |
| `JMP` `BEQ` `BCS` | | | target address |

`STORE` lists the register first, like `LOAD`, so the base address is always in `rs`.

After `SUB Rd, Rs`, `BEQ` branches if they were equal and `BCS` if `Rd < Rs` (unsigned).

## Rules that apply everywhere

- **Next instruction.** `PC = PC + 2` unless a jump is taken or the CPU stops. After `0xFE`,
  `PC` wraps to `0x00`.
- **Operands are read before anything is written.** In `ADD R1, R1`, both sides are the old `R1`.
  In `SUB`, `C` compares the old values.
- **Data addresses wrap.** `Rs + imm8` is modulo 256 and changes no flags.
- **Jump targets are even.** The assembler rejects odd ones. If a program builds one by changing
  its own code, the CPU ignores bit 0.
- **Self-modifying code is allowed.** A `STORE` is visible to the very next fetch.
- **HALT is `0x0`**, so a program that runs into unused memory stops.
- **Illegal instructions** stop the CPU with a fault. `PC` stays on the instruction, and registers,
  flags and memory don't change.
- **Endless loops** are legal. The emulator has a step limit so tests always finish.

## Assembly syntax

```asm
; comments run to the end of the line
start:  LDI   R0, 20        ; decimal
        LDI   R1, 0x16      ; hex
        ADD   R0, R1
        LDI   R3, result    ; a label is its address
        STORE R0, [R3]      ; same as [R3+0]
        HALT

        .org  0x80          ; continue at this address
result: .byte 0             ; literal bytes: .byte 1, 0x02, -1
```

- Mnemonics and register names ignore case. Labels are case-sensitive, match
  `[A-Za-z_][A-Za-z0-9_]*`, and can't be a mnemonic or a register name.
- A label can stand alone or precede an instruction, and can be used before it is defined.
- Immediates run from `-128` to `255`; `-1` is stored as `0xFF`.
- `.org` and `.byte` are assembler directives, not instructions.
- These are errors, reported with the line number: an unknown mnemonic, a wrong operand, a value out
  of range, an undefined or repeated label, an odd jump target, an instruction at an odd address,
  two items at the same address, and a program past 256 bytes.

## `.hex` output

Text in the format Verilog's `$readmemh` reads, so Stage 3 can load the same file:

```
10 14 // 00: LDI R0, 0x14
14 16 // 02: LDI R1, 0x16
51 00 // 04: ADD R0, R1
@80
00    // 80: .byte 0x00
```

Two hex digits per byte, `@` sets the address in hex, and `//` starts a comment. Bytes not listed are 0.

## Worked encodings

| Assembly | opcode | rd | rs | imm8 | Bytes |
|---|---|---|---|---|---|
| `LDI R0, 5` | 0001 | 00 | 00 | 00000101 | `10 05` |
| `ADD R0, R1` | 0101 | 00 | 01 | 00000000 | `51 00` |
| `LOAD R1, [R2+0x10]` | 0010 | 01 | 10 | 00010000 | `26 10` |
| `STORE R3, [R2]` | 0011 | 11 | 10 | 00000000 | `3E 00` |
| `BEQ 0x0C` | 1011 | 00 | 00 | 00001100 | `B0 0C` |

## Sample: Fibonacci into memory

Writes the first 14 Fibonacci numbers (0 to 233, all that fit in 8 bits) to `0x80`–`0x8D`.
On the last pass, both Fibonacci `ADD`s wrap past 255; those values are never stored.

```asm
        LDI   R0, 0         ; a
        LDI   R1, 1         ; b
        LDI   R2, 0x80      ; write pointer
loop:   STORE R0, [R2]
        STORE R1, [R2+1]
        ADD   R0, R1        ; the next two numbers
        ADD   R1, R0
        LDI   R3, 2
        ADD   R2, R3
        LDI   R3, 0x8E      ; one past the last byte
        SUB   R3, R2
        BEQ   done
        JMP   loop
done:   HALT
```
