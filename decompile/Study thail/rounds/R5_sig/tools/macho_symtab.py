#!/usr/bin/env python3
"""Minimal Mach-O 64 parser: LC_SYMTAB symbol list + section table.
Usage: macho_symtab.py <file> [--grep PATTERN] [--sections]
"""
import struct, sys, re

def uleb(data, off):
    res = 0; shift = 0
    while True:
        b = data[off]; off += 1
        res |= (b & 0x7f) << shift
        if not b & 0x80: break
        shift += 7
    return res, off

def parse(path):
    data = open(path, 'rb').read()
    magic = struct.unpack_from('<I', data, 0)[0]
    assert magic in (0xfeedfacf, 0xcffaedfe), hex(magic)
    ncmds, sizeofcmds = struct.unpack_from('<II', data, 16)
    off = 32
    symtab = None; sections = []; segs = []
    for _ in range(ncmds):
        cmd, cmdsize = struct.unpack_from('<II', data, off)
        if cmd == 0x2:  # LC_SYMTAB
            symoff, nsyms, stroff, strsize = struct.unpack_from('<IIII', data, off + 8)
            symtab = (symoff, nsyms, stroff, strsize)
        elif cmd == 0x19:  # LC_SEGMENT_64
            segname = data[off+8:off+24].rstrip(b'\0').decode('latin1')
            vmaddr, vmsize, fileoff, filesize = struct.unpack_from('<QQQQ', data, off + 24)
            nsects = struct.unpack_from('<I', data, off + 64)[0]
            segs.append((segname, vmaddr, vmsize, fileoff, filesize))
            so = off + 72
            for i in range(nsects):
                sectname = data[so:so+16].rstrip(b'\0').decode('latin1')
                sseg = data[so+16:so+32].rstrip(b'\0').decode('latin1')
                addr, size = struct.unpack_from('<QQ', data, so + 32)
                soff = struct.unpack_from('<I', data, so + 48)[0]
                flags = struct.unpack_from('<I', data, so + 64)[0]
                sections.append(dict(sect=sectname, seg=sseg, addr=addr, size=size, off=soff, flags=flags))
                so += 80
        off += cmdsize
    syms = []
    if symtab:
        symoff, nsyms, stroff, strsize = symtab
        strtab = data[stroff:stroff+strsize]
        for i in range(nsyms):
            n_strx, n_type, n_sect, n_desc, n_value = struct.unpack_from('<IBBHQ', data, symoff + i*16)
            if n_strx == 0: continue
            end = strtab.find(b'\0', n_strx)
            name = strtab[n_strx:end].decode('latin1')
            syms.append((n_value, name, n_type, n_sect, n_desc))
    return data, syms, sections, segs

if __name__ == '__main__':
    path = sys.argv[1]
    data, syms, sections, segs = parse(path)
    args = sys.argv[2:]
    if '--sections' in args:
        print(f"{'seg':<16}{'sect':<18}{'addr':>12}{'size':>12}{'off':>12}")
        for s in sections:
            print(f"{s['seg']:<16}{s['sect']:<18}{s['addr']:>12x}{s['size']:>12x}{s['off']:>12x}")
    if '--grep' in args:
        pat = args[args.index('--grep')+1]
        rx = re.compile(pat)
        n = 0
        for val, name, t, sec, d in sorted(syms):
            if rx.search(name):
                print(f"0x{val:012x} {name}")
                n += 1
        print(f"# {n} matches of {pat} (total syms {len(syms)})", file=sys.stderr)
    if not args:
        print(f"# {len(syms)} symbols", file=sys.stderr)
