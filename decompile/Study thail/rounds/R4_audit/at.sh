#!/bin/sh
# at.sh <line> [n]  -- print lines around L, clipped to 220 chars each
L=$1; N=${2:-12}
S=$((L-N+1)); [ $S -lt 1 ] && S=1
awk -v s=$S -v e=$((L+N)) 'NR>=s && NR<=e {printf "%d: %s\n", NR, substr($0,1,220)}' /var/minis/workspace/StudyThai/decomp/A/decompiled.js
