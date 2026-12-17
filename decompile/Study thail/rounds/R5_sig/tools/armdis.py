#!/usr/bin/env python3
"""Disassemble a VA range of the StudyThai Mach-O and annotate ADRP/ADD/LDR targets."""
import sys, struct
sys.path.insert(0, '/var/minis/workspace/StudyThai/decomp/R5_sig/tools')
from xref import DATA, SECTS, SYMS, sect, va_to_off, off_to_va
import capstone

CS = capstone.Cs(capstone.CS_ARCH_ARM64, capstone.CS_MODE_ARM)
CS.detail = True

def cstr(va, maxlen=120):
    o = va_to_off(va)
    if o is None: return None
    e = DATA.find(b'\0', o, o + maxlen)
    b = DATA[o:e]
    try:
        s = b.decode('utf-8')
    except Exception:
        return None
    if len(s) >= 3 and all(32 <= ord(c) < 127 or c in '\n\t' for c in s):
        return s
    return None

def disasm(va_start, va_end):
    off = va_to_off(va_start)
    buf = DATA[off:off + (va_end - va_start)]
    out = []
    pages = {}
    for ins in CS.disasm(buf, va_start):
        note = ''
        m = ins.mnemonic; op = ins.op_str
        if m == 'adrp':
            reg = op.split(',')[0]
            try:
                pages[reg] = int(op.split('#')[1].split(',')[0], 16)
            except Exception:
                pass
        else:
            try:
                parts = [p.strip() for p in op.split(',')]
                base = parts[1].split(' ')[0] if len(parts) > 1 else ''
                if base in pages:
                    if m == 'add' and parts[1].startswith('#'):
                        addr = pages[base] + int(parts[1].split('#')[1], 16)
                        pages.pop(base, None)
                        s = cstr(addr)
                        note = f"  ; -> {addr:#x} {s!r}" if s else f"  ; -> {addr:#x}"
                    elif m == 'ldr' and parts[1].startswith('#'):
                        addr = pages[base] + int(parts[1].split('#')[1], 16)
                        s = cstr(addr)
                        note = f"  ; -> {addr:#x} {s!r}" if s else f"  ; page {addr:#x}"
            except Exception:
                pass
        out.append(f"{ins.address:#012x}:  {ins.bytes.hex():<9} {m:<9} {op}{note}")
    return out

if __name__ == '__main__':
    start = int(sys.argv[1], 16)
    end = int(sys.argv[2], 16) if len(sys.argv) > 2 else start + 0x200
    print('\n'.join(disasm(start, end)))
