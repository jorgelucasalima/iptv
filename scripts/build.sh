#!/usr/bin/env bash
# Empacota e assina o app como .wgt usando o Tizen CLI.
# Uso: ./scripts/build.sh [perfil-de-certificado]
# Pré-requisito: Tizen Studio instalado e um perfil criado no Certificate Manager.
set -euo pipefail
cd "$(dirname "$0")/.."

TIZEN="${TIZEN:-$(command -v tizen || echo "$HOME/tizen-studio/tools/ide/bin/tizen")}"
PROFILE="${1:-${TIZEN_PROFILE:-iptv}}"
OUT=".buildResult"

[ -x "$TIZEN" ] || { echo "Tizen CLI não encontrado. Defina TIZEN=/caminho/para/tizen"; exit 1; }

rm -rf "$OUT" && mkdir -p "$OUT"
# Copia só o que vai para a TV (sem testes, docs e scripts)
cp -r config.xml index.html icon.png css js "$OUT/"

"$TIZEN" package -t wgt -s "$PROFILE" -- "$OUT"
ls -1 "$OUT"/*.wgt
