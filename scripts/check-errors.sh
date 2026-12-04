#!/usr/bin/env bash
# 오류 예제(tests/error-catalog)를 진짜 Kotlin으로 컴파일해서, kotlinc가 내는 첫 오류 문장이
# 파일의 "// Kotlin:" 줄과 같은지 비교한다 (DECISIONS.md D-101). "(받아들임)"이면 kotlinc가
# 오류 없이 컴파일해야 한다. 마중의 "진짜 Kotlin에서는" 문장이 이 줄과 같은지는 bun test가 본다.
# 필요한 것: kotlinc
set -u

root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

pass=0
fail=0

for f in "$root"/tests/error-catalog/*.kt "$root"/tests/error-catalog/*.kts; do
  [ -e "$f" ] || continue
  rel="${f#"$root"/}"
  expected="$(sed -n 's|^// Kotlin: ||p' "$f" | head -1)"
  if [ -z "$expected" ]; then
    echo "✗ $rel  (// Kotlin: 줄이 없음)"
    fail=$((fail + 1))
    continue
  fi

  if [[ "$f" == *.kts ]]; then
    kotlinc -script "$f" > /dev/null 2> "$tmp/err.txt"
  else
    kotlinc "$f" -d "$tmp/out" > /dev/null 2> "$tmp/err.txt"
  fi
  status=$?
  # "file:3:5: error: 메시지" → "메시지"
  actual="$(grep -m1 ': error: ' "$tmp/err.txt" | sed 's/^.*: error: //')"

  if [ "$expected" = "(받아들임)" ]; then
    if [ $status -eq 0 ] && [ -z "$actual" ]; then
      echo "✓ $rel  (받아들임)"
      pass=$((pass + 1))
    else
      echo "✗ $rel  Kotlin이 받아들이지 않음: $actual"
      fail=$((fail + 1))
    fi
  elif [ "$actual" = "$expected" ]; then
    echo "✓ $rel"
    pass=$((pass + 1))
  else
    echo "✗ $rel"
    echo "  기대:   $expected"
    echo "  kotlinc: $actual"
    fail=$((fail + 1))
  fi
done

echo
echo "통과 $pass, 실패 $fail"
[ $fail -eq 0 ]
