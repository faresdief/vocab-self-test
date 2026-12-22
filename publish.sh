#!/bin/sh
# بصمة النسخة (build fingerprint) في مكان واحد بس: السطرين اللي تحت.
# غيّر القيمة هنا وشغّل السكربت، فبيتحدّث drills.js وكل صفحات التدريبات
# بنفس القيمة، وصفحات المنصة (الرئيسية وعن المنصة) ببصمة واحدة برضه،
# ومفيش مكان تاني محتاج تعديل.
set -eu
cd "$(dirname "$0")"

BUILD="BAC-DRILLS-BUILD-2026-12-22-1"
PLATFORM="BAC-PLATFORM-BUILD-2026-12-19-1"

PAGES=""
for f in *.html; do
  if grep -q 'drills\.js' "$f"; then PAGES="$PAGES $f"; fi
done
FILES="drills.js$PAGES"

for f in $FILES; do
  sed "s/BAC-DRILLS-BUILD-[A-Za-z0-9-]*/$BUILD/g" "$f" > "$f.publish.tmp"
  mv "$f.publish.tmp" "$f"
done

# صفحات المنصة: الاتنين بنفس البصمة (كانوا قيمتين مختلفتين).
PLATFORM_PAGES="index.html about.html"
for f in $PLATFORM_PAGES; do
  sed "s/BAC-PLATFORM-BUILD-[A-Za-z0-9-]*/$PLATFORM/g" "$f" > "$f.publish.tmp"
  mv "$f.publish.tmp" "$f"
done

echo "build: $BUILD"
echo "stamped:$FILES"
left=$(grep -ho 'BAC-DRILLS-BUILD-[A-Za-z0-9-]*' $FILES | sort -u | wc -l | tr -d ' ')
echo "distinct fingerprints left: $left"
[ "$left" = "1" ] || { echo "ERROR: more than one fingerprint value" >&2; exit 1; }
pleft=$(grep -ho 'BAC-PLATFORM-BUILD-[A-Za-z0-9-]*' $PLATFORM_PAGES | sort -u | wc -l | tr -d ' ')
echo "distinct platform fingerprints left: $pleft"
[ "$pleft" = "1" ] || { echo "ERROR: more than one platform fingerprint value" >&2; exit 1; }
