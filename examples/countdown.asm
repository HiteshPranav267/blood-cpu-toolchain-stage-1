; Count R0 down from 5 to 0.
        LDI   R0, 5
        LDI   R1, 1
loop:   SUB   R0, R1
        BEQ   done
        JMP   loop
done:   HALT
