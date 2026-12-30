; Add two numbers and store the sum at `result`.
        LDI   R0, 20
        LDI   R1, 0x16      ; 22
        ADD   R0, R1        ; R0 = 42
        LDI   R3, result
        STORE R0, [R3]
        HALT

        .org  0x80
result: .byte 0
