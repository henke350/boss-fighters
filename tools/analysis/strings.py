"""Minimal 'strings': print printable ASCII/UTF-8 runs (>= n chars) from a binary file."""
import re, sys
data = open(sys.argv[1], "rb").read()
n = int(sys.argv[2]) if len(sys.argv) > 2 else 4
for m in re.finditer(rb"[\x20-\x7e]{%d,}" % n, data):
    print(m.group().decode("ascii"))
