#!/usr/bin/env python3
# Dump the Hermes HBC v96 string table (UTF-8 + UTF-16 strings) to a TSV file.
import sys, os
sys.path.insert(0, '/usr/lib/python3.12/site-packages')
from hermes_dec.parsers.hbc_file_parser import HBCReader, StringKind

path = sys.argv[1] if len(sys.argv) > 1 else '/var/minis/workspace/StudyThai/ipa/Payload/StudyThai.app/main.jsbundle'
out = sys.argv[2] if len(sys.argv) > 2 else '/var/minis/workspace/StudyThai/decomp/A/strings.tsv'

r = HBCReader()
r.read_whole_file(open(path,"rb"))

# r.strings is the decoded list of python str
print("string count:", len(r.strings))

kind_names = {v: k for k, v in vars(StringKind).items() if not k.startswith('_')}

with open(out, 'w', encoding='utf-8') as f:
    f.write("string_id\tkind\thexlen\tvalue\n")
    for i, s in enumerate(r.strings):
        if s is None:
            continue
        # determine kind
        k = ''
        try:
            if i < len(r.small_string_table):
                k = kind_names.get(r.small_string_table[i].kind, str(r.small_string_table[i].kind))
            else:
                o = r.overflow_string_table[i - len(r.small_string_table)]
                k = kind_names.get(o.kind, str(o.kind))
        except Exception:
            k = '?'
        val = s.replace('\\', '\\\\').replace('\t', '\\t').replace('\n', '\\n').replace('\r', '\\r')
        f.write("%d\t%s\t%d\t%s\n" % (i, k, len(s), val))

print("wrote", out)
