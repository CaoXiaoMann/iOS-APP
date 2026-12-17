#!/bin/sh
F=/var/minis/workspace/StudyThai/decomp/A/decompiled.js
while IFS=$(printf '\t') read -r ln ok want rest; do
  [ "$ok" = "FAIL" ] || continue
  w=$(echo "$want" | tr -d '?')
  lo=$((ln-60)); [ $lo -lt 1 ] && lo=1; hi=$((ln+60))
  hit=$(awk -v s=$lo -v e=$hi -v w="$w" 'NR>=s && NR<=e && index($0,w)>0 {print NR":"substr($0,1,90); exit}' "$F")
  printf '%s\twant=%s\t-> %s\n' "$ln" "$want" "$hit"
done < results.tsv
