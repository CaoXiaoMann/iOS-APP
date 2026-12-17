#!/bin/sh
# Read-only GET probes against https://studythai.ai (no credentials, no writes).
# Each response saved to probes/NN_<name>.txt with status line + headers + body.
set -u
BASE=https://studythai.ai
OUT=/var/minis/workspace/StudyThai/decomp/R2_contract/probes
mkdir -p "$OUT"
UA='StudyThai.ai/1.0.16 (ai.studythai.mobile; build 258; iOS 15.1) probe/readonly'

probe() {
  n="$1"; name="$2"; path="$3"; extra="$4"
  f="$OUT/${n}_${name}.txt"
  {
    echo "### GET $BASE$path"
    echo "### time: $(date -u '+%Y-%m-%dT%H:%M:%SZ')"
    echo "### extra headers: ${extra:-none}"
    echo "--- response ---"
  } > "$f"
  if [ -n "$extra" ]; then
    curl -sS -i --max-time 25 -A "$UA" -H "$extra" "$BASE$path" >> "$f" 2>&1
  else
    curl -sS -i --max-time 25 -A "$UA" "$BASE$path" >> "$f" 2>&1
  fi
  echo >> "$f"
  echo "=== $n $name : status: $(head -c 400 "$f" | rg -o 'HTTP/[0-9.]+ [0-9]+' | head -1) size=$(wc -c < "$f")"
  sleep 1
}

probe 01 health            "/api/health" ""
probe 02 app_config        "/api/app/config" ""
probe 03 app_version       "/api/app/version?channel=production" ""
probe 04 due_count         "/api/study/due-count" ""
probe 05 session_v3_learn  "/api/study/session/v3?mode=learn&locale=zh" ""
probe 06 word_lists_study  "/api/study/word-lists" ""
probe 07 daily_usage       "/api/study/daily-usage" ""
probe 08 learned           "/api/study/learned?filter=all&page=1&limit=5" ""
probe 09 suspended         "/api/study/suspended-words" ""
probe 10 word_lists_public "/api/word-lists/public?tab=official&limit=3" ""
probe 11 dictionary_lookup "/api/dictionary/lookup-v2?word=%E0%B8%AA%E0%B8%A7%E0%B8%B1%E0%B8%AA%E0%B8%94%E0%B8%B5" ""
probe 12 signature_boot    "/api/signature/bootstrap" ""
probe 13 auth_get_session  "/api/auth/get-session" ""
probe 14 session_v3_signed_headers_only "/api/study/session/v3?mode=learn&locale=zh&currentWordListId=test" ""
echo DONE
