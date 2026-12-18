#!/bin/sh
# Installazione dell'assistente su Mac: controlla che ci sia Node 22 o più, poi lascia fare ad assistant.mjs
# («node assistant.mjs installa»). Non installa niente da solo e non mette niente all'avvio del computer.
# Su Mac la strada di tutti i giorni è l'app (mac/); questa è quella a mano. Uso: sh install.sh [--nome "Nome Cognome"] [--crea]
if ! command -v node >/dev/null 2>&1; then
  echo "Node non c'è. Installalo (serve la 22 o più): brew install node"
  exit 1
fi
if [ "$(node -p "process.versions.node.split('.')[0]")" -lt 22 ]; then
  echo "Node è troppo vecchio: serve la 22 o più. Aggiornalo: brew upgrade node"
  exit 1
fi
exec node "$(dirname "$0")/assistant.mjs" installa "$@"
