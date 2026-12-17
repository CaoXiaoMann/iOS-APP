#!/usr/bin/env python3
"""Minimal Mach-O reader: section list + ObjC class/method dump for selected classes.
Also dumps __swift5_reflstr (Swift reflection field names) - very useful for
custom Swift modules (StudyThaiSignature / NativeAudio / NativeRecorder / CapML)."""
import struct, sys, re

PATH = "/var/minis/workspace/StudyThai/ipa/Payload/StudyThai.app/StudyThai"
d = open(PATH, 'rb').read()
magic, cputype, cpusub, filetype, ncmds, sizeofcmds, flags, reserved = struct.unpack_from('<IiiIIIII', d, 0)
print("magic %x ncmds=%d sizeofcmds=%d" % (magic, ncmds, sizeofcmds))

off = 32
segs = []   # (name, vmaddr, vmsize, fileoff, filesize)
secs = []   # (sectname, segname, addr, size, offset)
for _ in range(ncmds):
    cmd, cmdsize = struct.unpack_from('<II', d, off)
    if cmd == 0x19:  # LC_SEGMENT_64
        name = d[off+8:off+24].split(b'\x00')[0].decode('latin1')
        vmaddr, vmsize, fileoff, filesize, maxprot, initprot, nsects, flags = struct.unpack_from('<QQQQIIII', d, off+24)
        segs.append((name, vmaddr, vmsize, fileoff, filesize))
        so = off + 72
        for _i in range(nsects):
            sectname = d[so:so+16].split(b'\x00')[0].decode('latin1')
            segname = d[so+16:so+32].split(b'\x00')[0].decode('latin1')
            addr, size, offset = struct.unpack_from('<QQI', d, so+32)
            secs.append((sectname, segname, addr, size, offset))
            so += 80
    off += cmdsize

print("segments:", [(s[0], hex(s[1]), s[3], s[4]) for s in segs])

BASE = 0x100000000
def unwrap(v):
    # dyld chained fixups (DYLD_CHAINED_PTR_64): target = bits[0:36] + image base
    if v == 0:
        return 0
    t = v & 0xFFFFFFFFF
    cand = BASE + t
    if 0x100000000 <= cand < 0x102000000:
        return cand
    return v

def vm2off(vm):
    for name, vmaddr, vmsize, fileoff, filesize in segs:
        if vmaddr and vmaddr <= vm < vmaddr + vmsize:
            o = fileoff + (vm - vmaddr)
            if 0 <= o < len(d):
                return o
    return None

def cstr(o):
    if o is None: return None
    e = d.find(b'\x00', o)
    return d[o:e].decode('utf-8', 'replace')

secmap = {(s[0], s[1]): s for s in secs}
def sec(name, seg=None):
    for s in secs:
        if s[0] == name and (seg is None or s[1] == seg):
            return s
    return None

# ---- dump Swift reflection strings -------------------------------------
swift_refl = [s for s in secs if 'swift5_reflstr' in s[0] or s[0] == '__swift5_reflstr']
out = open('/var/minis/workspace/StudyThai/decomp/B/strings/swift5_reflstr.txt', 'w')
for s in swift_refl:
    blob = d[s[4]:s[4]+s[3]]
    for m in re.finditer(rb'[\x20-\x7e]{3,}', blob):
        out.write("0x%08x\t%s\n" % (s[4]+m.start(), m.group(0).decode('latin1')))
out.close()
print("swift5 sections:", [(s[0], s[3]) for s in swift_refl])

# ---- ObjC class dump ---------------------------------------------------
classlist = sec('__objc_classlist')
methname = sec('__objc_methname')
print("objc_classlist:", classlist)
if classlist:
    n = classlist[3] // 8
    targets = sys.argv[1:]
    found = {}
    for i in range(n):
        ptr = unwrap(struct.unpack_from('<Q', d, classlist[4] + i*8)[0])
        co = vm2off(ptr)
        if co is None: continue
        # class_t: isa, superclass, cache, vtable, data
        try:
            isa, sup, cache, vtab, data = struct.unpack_from('<QQQQQ', d, co)
            data = unwrap(data)
        except Exception:
            continue
        data_off = vm2off(data & 0x00007ffffffffff8) if data else None
        if data_off is None:
            continue
        nameptr = unwrap(struct.unpack_from('<Q', d, data_off + 24)[0])
        cname = cstr(vm2off(nameptr)) if nameptr else None
        if not cname: continue
        if targets and not any(t.lower() in cname.lower() for t in targets):
            continue
        found[cname] = (ptr, data_off)
    print("matched classes:", list(found))
    with open('/var/minis/workspace/StudyThai/decomp/B/strings/objc_custom_classes.txt', 'w') as f:
        for cname, (ptr, data_off) in sorted(found.items()):
            f.write("\n== class %s @0x%x\n" % (cname, ptr))
            flags, istart, isize, resv, ivarlayout, nm, baseMethods, baseProtocols, ivars, weakIvar, baseProps = struct.unpack_from('<IIIIQQQQQQQ', d, data_off)
            baseMethods = unwrap(baseMethods); baseProps = unwrap(baseProps)
            # methods
            mo = vm2off(baseMethods) if baseMethods else None
            if mo:
                entsize_flags, count = struct.unpack_from('<II', d, mo)
                entsize = entsize_flags & 0xffff
                if entsize == 0: entsize = 24
                f.write("  -- instance methods (%d)\n" % count)
                for j in range(count):
                    e = mo + 8 + j*entsize
                    if e + 16 > len(d): break
                    selptr, typesptr, imp = struct.unpack_from('<QQQ', d, e) if entsize >= 24 else (0,0,0)
                    selptr = unwrap(selptr)
                    sel = cstr(vm2off(selptr)) if selptr else None
                    if sel:
                        f.write("     - %s\n" % sel)
            po = vm2off(baseProps) if baseProps else None
            if po:
                entsize_flags, count = struct.unpack_from('<II', d, po)
                entsize = entsize_flags & 0xffff or 16
                f.write("  -- properties (%d)\n" % count)
                for j in range(count):
                    e = po + 8 + j*entsize
                    nmp = unwrap(struct.unpack_from('<Q', d, e)[0])
                    pn = cstr(vm2off(nmp)) if nmp else None
                    if pn: f.write("     @property %s\n" % pn)
    print("wrote objc_custom_classes.txt")
