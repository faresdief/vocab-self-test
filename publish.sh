#!/bin/sh
# بصمة النسخة (build fingerprint) في مكان واحد بس: السطر اللي تحت.
# غيّر القيمة هنا وشغّل السكربت، فبيتحدّث drills.js وكل صفحات التدريبات
# بنفس القيمة، ومفيش مكان تاني محتاج تعديل.
set -eu
cd "$(dirname "$0")"

BUILD="BAC-DRILLS-BUILD-2026-12-18-4"

PAGES=""
for f in *.html; do
  if grep -q 'drills\.js' "$f"; then PAGES="$PAGES $f"; fi
done
FILES="drills.js$PAGES"

for f in $FILES; do
  sed "s/BAC-DRILLS-BUILD-[A-Za-z0-9-]*/$BUILD/g" "$f" > "$f.publish.tmp"
  mv "$f.publish.tmp" "$f"
done

echo "build: $BUILD"
echo "stamped:$FILES"
left=$(grep -ho 'BAC-DRILLS-BUILD-[A-Za-z0-9-]*' $FILES | sort -u | wc -l | tr -d ' ')
echo "distinct fingerprints left: $left"
[ "$left" = "1" ] || { echo "ERROR: more than one fingerprint value" >&2; exit 1; }
