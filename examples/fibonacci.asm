; Write the first 14 Fibonacci numbers to 0x80-0x8D: all that fit in 8 bits.
        LDI   R0, 0         ; a
        LDI   R1, 1         ; b
        LDI   R2, table     ; write pointer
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

        .org  0x80
table:
