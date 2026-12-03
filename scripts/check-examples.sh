#!/usr/bin/env bash
# 예제를 진짜 Kotlin으로 실행해서, 파일 끝의 "// 출력:" 블록과 같은지 비교한다.
# 서랍(examples/drawer)은 따로 실행하지 않고 문제와 함께 컴파일한다.
# 필요한 것: kotlinc, java
#   .kts  → kotlinc -script
#   .kt   → kotlinc로 jar를 만든 뒤 java -jar
set -u

root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

pass=0
fail=0

while IFS= read -r f; do
  rel="${f#"$root"/}"

  # "// 출력:" 다음 줄부터 앞의 "// " 또는 "//"를 떼어 기대 출력을 만든다.
  awk 'found { sub(/^\/\/ ?/, ""); print } /^\/\/ 출력:$/ { found = 1 }' "$f" > "$tmp/expected.txt"
  if ! grep -q '^// 출력:$' "$f"; then
    echo "✗ $rel  (// 출력: 블록이 없음)"
    fail=$((fail + 1))
    continue
  fi

  # 문제는 서랍(examples/drawer)과 함께 컴파일한다: 같은 패키지의 여러 파일 (DESIGN 13절, D-95).
  extra=()
  if [[ "$rel" == examples/problems/* ]]; then
    extra=("$root"/examples/drawer/*.kt)
  fi

  if [[ "$f" == *.kts ]]; then
    kotlinc -script "$f" > "$tmp/actual.txt" 2> "$tmp/err.txt"
    status=$?
  else
    rm -f "$tmp/app.jar"
    kotlinc "${extra[@]}" "$f" -include-runtime -d "$tmp/app.jar" 2> "$tmp/err.txt" \
      && java -jar "$tmp/app.jar" > "$tmp/actual.txt" 2>> "$tmp/err.txt"
    status=$?
  fi

  if [ "$status" -ne 0 ]; then
    echo "✗ $rel  (컴파일 또는 실행 실패)"
    cat "$tmp/err.txt"
    fail=$((fail + 1))
    continue
  fi

  if diff -u "$tmp/expected.txt" "$tmp/actual.txt" > "$tmp/diff.txt"; then
    echo "✓ $rel"
    pass=$((pass + 1))
  else
    echo "✗ $rel  (출력이 다름: - 기대, + 실제)"
    cat "$tmp/diff.txt"
    fail=$((fail + 1))
  fi
done < <(find "$root/examples" \( -name '*.kt' -o -name '*.kts' \) -not -path '*/examples/drawer/*' | sort)

echo
echo "통과 $pass, 실패 $fail"
[ "$fail" -eq 0 ]
