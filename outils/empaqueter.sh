#!/bin/sh
# Fabrique entre-nous-hebergement.zip : seulement les fichiers de l'appli, à poser sur un serveur web (HTTPS).
set -e
cd "$(dirname "$0")/.."
OUT="${1:-entre-nous-hebergement.zip}"
rm -f "$OUT"
zip -qr "$OUT" index.html sw.js manifest.webmanifest css js icons fonts LICENSE -x '*.DS_Store'
echo "Créé : $OUT"
unzip -l "$OUT" | tail -1
