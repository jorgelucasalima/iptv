#!/usr/bin/env bash
# Conecta na TV, instala e abre o app.
# Uso: ./scripts/install.sh IP_DA_TV [perfil-de-certificado]
set -euo pipefail
cd "$(dirname "$0")/.."

TV_IP="${1:?Informe o IP da TV: ./scripts/install.sh 192.168.0.50}"
PROFILE="${2:-${TIZEN_PROFILE:-iptv}}"
TIZEN="${TIZEN:-$(command -v tizen || echo "$HOME/tizen-studio/tools/ide/bin/tizen")}"
SDB="${SDB:-$(command -v sdb || echo "$HOME/tizen-studio/tools/sdb")}"
APP_ID="JlaIptv001.TizenIPTV"

./scripts/build.sh "$PROFILE"
WGT="$(ls -1 .buildResult/*.wgt | head -1)"

"$SDB" connect "$TV_IP:26101"
SERIAL="$("$SDB" devices | awk -v ip="$TV_IP" '$1 ~ ip {print $3; exit}')"
SERIAL="${SERIAL:-$("$SDB" devices | awk 'NR>1 && $3!="" {print $3; exit}')}"
echo "TV: $SERIAL"

"$TIZEN" install -n "$WGT" -t "$SERIAL"
"$TIZEN" run -p "$APP_ID" -t "$SERIAL"
