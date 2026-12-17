#!/usr/bin/env python3
"""Find string VAs and code xrefs (ADRP+ADD / ADRP+LDR) in a Mach-O arm64 binary."""
import struct, sys, re
sys.path.insert(0, '/var/minis/workspace/StudyThai/decomp/R5_sig/tools')
from macho_symtab import parse

BIN = '/var/minis/workspace/StudyThai/ipa/Payload/StudyThai.app/StudyThai'
DATA, SYMS, SECTS, SEGS = parse(BIN)

def sect(name):
    for s in SECTS:
        if s['sect'] == name: return s
    raise KeyError(name)

def va_to_off(va):
    for s in SECTS:
        if s['addr'] <= va < s['addr'] + s['size']:
            return s['off'] + (va - s['addr'])
    return None

def off_to_va(off):
    for s in SECTS:
        if s['off'] <= off < s['off'] + s['size']:
            return s['addr'] + (off - s['off'])
    return None

def find_str(needle, limit=5):
    """find C-string occurrences in __cstring / __objc_methname / objc_classname"""
    out = []
    b = needle.encode() if isinstance(needle, str) else needle
    start = 0
    while len(out) < limit:
        i = DATA.find(b, start)
        if i < 0: break
        va = off_to_va(i)
        if va: out.append((i, va))
        start = i + 1
    return out

def sx(v, bits):
    return v - (1 << bits) if v & (1 << (bits - 1)) else v

def scan_text(target_lo, target_hi):
    """return list of (pc_va, kind) where an ADRP+ADD/LDR resolves into [target_lo,target_hi)"""
    t = sect('__text'); off = t['off']; size = t['size']; base = t['addr']
    buf = DATA[off:off+size]
    hits = []
    n = size // 4
    words = struct.unpack_from('<%dI' % n, buf, 0)
    for i, w in enumerate(words):
        if (w & 0x9F000000) != 0x90000000:  # ADRP
            continue
        rd = w & 0x1f
        immlo = (w >> 29) & 0x3
        immhi = (w >> 5) & 0x7ffff
        imm = sx((immhi << 2) | immlo, 21) << 12
        pc = base + i*4
        page = (pc & ~0xfff) + imm
        if i + 1 >= n: continue
        w2 = words[i+1]
        # ADD (immediate) 64-bit, Rd==rd
        if (w2 & 0xFF800000) == 0x91000000 and (w2 & 0x1f) == rd:
            imm12 = (w2 >> 10) & 0xfff
            sh = (w2 >> 22) & 1
            if sh: imm12 <<= 12
            addr = (page + imm12) & 0xffffffffffffffff
            if target_lo <= addr < target_hi:
                hits.append((pc, addr, 'adrp+add'))
        # LDR (literal) 64-bit
        elif (w2 & 0xFF000000) == 0x58000000 and (w2 & 0x1f) == rd:
            imm19 = sx((w2 >> 5) & 0x7ffff, 19) * 4
            addr = (base + (i+1)*4 + imm19) & 0xffffffffffffffff
            if target_lo <= addr < target_hi:
                hits.append((pc, addr, 'adrp+ldr'))
    return hits

def find_func_start(pc_va, back=0x6000):
    """scan backwards for a likely function prologue marker (stp x29/x30 or sub sp)"""
    t = sect('__text'); base = t['addr']
    # use __unwind_info? simplified: look for 0xd1000... sub sp / stp x29, x30 patterns
    off = va_to_off(pc_va)
    start = max(t['off'], off - back)
    lo = (start - t['off']) // 4
    hi = (off - base) // 4
    best = None
    for i in range(hi, lo, -1):
        w = struct.unpack_from('<I', DATA, t['off'] + i*4)[0]
        # stp x29, x30, [sp, #imm]!  -> 0xA9..7BFD  (pacibsp variants 0xD503237F preamble)
        if w == 0xd503237f:  # pacibsp
            best = base + i*4; break
        if (w & 0xFFC003FF) == 0xA9807BFD:  # stp x29,x30,[sp,#..]!
            best = base + i*4
    return best

if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'str':
        for needle in sys.argv[2:]:
            for off, va in find_str(needle):
                print(f"{va:#x} off={off:#x} {sect_of(va)} {needle!r}" if False else f"{va:#x} off={off:#x} {needle!r}")
    elif cmd == 'xref':
        needle = sys.argv[2]
        lo = int(sys.argv[3], 16) if len(sys.argv) > 3 else 0x100
        for off, va in find_str(needle):
            print(f"--- string {needle!r} @ {va:#x}")
            for pc, addr, kind in scan_text(va, va + max(lo, len(needle))):
                print(f"  xref {pc:#x} -> {addr:#x} ({kind})  func~{find_func_start(pc) or 0:#x}")
