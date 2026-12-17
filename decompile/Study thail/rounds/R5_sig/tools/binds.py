#!/usr/bin/env python3
"""Resolve Mach-O arm64 stub -> imported symbol name via LC_DYLD_CHAINED_FIXUPS."""
import struct, sys
sys.path.insert(0, '/var/minis/workspace/StudyThai/decomp/R5_sig/tools')
from xref import DATA, SECTS, SEGS, sect, va_to_off, off_to_va

def load_cmds():
    ncmds = struct.unpack_from('<I', DATA, 16)[0]
    off = 32; out = []
    for _ in range(ncmds):
        cmd, size = struct.unpack_from('<II', DATA, off)
        out.append((cmd, off, size))
        off += size
    return out

CMDS = load_cmds()
FIX_CACHE = {}

def parse_fixups():
    if FIX_CACHE: return FIX_CACHE
    c = [x for x in CMDS if x[0] == 0x80000034]
    if not c: raise SystemExit('no chained fixups')
    _, off, _ = c[0]
    dataoff = struct.unpack_from('<I', DATA, off + 8)[0]
    base = dataoff
    ver, starts_off, imports_off, symbols_off, nimports, ifmt, sfmt = struct.unpack_from('<7I', DATA, base)
    imports = []
    for i in range(nimports):
        if ifmt == 1:
            v = struct.unpack_from('<I', DATA, base + imports_off + i*4)[0]
            nameoff = (v >> 9) & 0x7fffff
        elif ifmt == 3:  # DYLD_CHAINED_IMPORT_ADDEND64
            v = struct.unpack_from('<Q', DATA, base + imports_off + i*8)[0]
            nameoff = (v >> 32) & 0xffffffff
        elif ifmt == 2:  # DYLD_CHAINED_IMPORT_ADDEND
            v = struct.unpack_from('<I', DATA, base + imports_off + i*4)[0]
            nameoff = (v >> 9) & 0x7fffff
        else:
            raise SystemExit('unsupported imports_format %d' % ifmt)
        imports.append(symname(nameoff))
    def symname(noff):
        e = DATA.find(b'\0', base + symbols_off + noff)
        return DATA[base + symbols_off + noff:e].decode('utf-8', 'replace')
    imports = []
    for i in range(nimports):
        v = struct.unpack_from('<I', DATA, base + imports_off + i*4)[0]
        libord = v & 0xff
        nameoff = (v >> 9) & 0x7fffff
        imports.append(symname(nameoff))
    # segment info
    img = base + starts_off
    seg_count = struct.unpack_from('<I', DATA, img)[0]
    seg_off = struct.unpack_from('<%dI' % seg_count, DATA, img + 4)
    binds = {}   # address -> symbol name
    for i in range(seg_count):
        if seg_off[i] == 0: continue
        si = img + seg_off[i]
        size, page_size, ptr_fmt, seg_offset, maxvalid, page_count = struct.unpack_from('<IHHQIH', DATA, si)
        pages = struct.unpack_from('<%dH' % page_count, DATA, si + 22)
        for pg, start in enumerate(pages):
            if start == 0xFFFF: continue
            addr = seg_offset + pg * page_size + start
            while True:
                fo = va_to_off(addr)
                if fo is None: break
                ent = struct.unpack_from('<Q', DATA, fo)[0]
                nxt = (ent >> 51) & 0xfff
                if ent >> 63:   # bind
                    ordinal = ent & 0xffffff
                    addend = (ent >> 24) & 0xff
                    nm = imports[ordinal] if ordinal < len(imports) else '?%d' % ordinal
                    binds[addr] = (nm, addend)
                if nxt == 0: break
                addr += nxt * 4
    FIX_CACHE['binds'] = binds
    FIX_CACHE['imports'] = imports
    return FIX_CACHE

def resolve_slot(va):
    b = parse_fixups()['binds']
    return b.get(va)

def scan_stubs():
    """return dict: stub_addr -> (symbol, got_addr)"""
    t = sect('__stubs'); off = t['off']; size = t['size']; base = t['addr']
    out = {}
    for i in range(size // 12):
        a = base + i*12
        w0, w1, w2 = struct.unpack_from('<3I', DATA, off + i*12)
        if (w0 & 0x9F000000) != 0x90000000: continue
        rd = w0 & 0x1f
        imm = (((w0 >> 5) & 0x7ffff) << 2 | ((w0 >> 29) & 3))
        if imm & (1 << 20): imm -= (1 << 21)
        page = (a & ~0xfff) + (imm << 12)
        if (w1 & 0xFFC00000) == 0xF9400000:
            imm12 = ((w1 >> 10) & 0xfff) * 8
            got = page + imm12
            out[a] = (got, resolve_slot(got))
    return out

if __name__ == '__main__':
    import re
    stubs = scan_stubs()
    pat = sys.argv[1] if len(sys.argv) > 1 else '.'
    rx = re.compile(pat, re.I)
    n = 0
    for a, (got, sym) in sorted(stubs.items()):
        name = sym[0] if sym else None
        if name and rx.search(name):
            print(f"stub {a:#x} -> got {got:#x}  {name}")
            n += 1
    print(f"# {n} matching stubs / {len(stubs)} stubs resolved", file=sys.stderr)
