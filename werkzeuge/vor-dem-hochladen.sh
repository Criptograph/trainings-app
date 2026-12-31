#!/bin/zsh
# Vor jedem Hochladen ausführen.
# 1. Schreibt die Liste der Offline-Dateien und die Versionsnummer in sw.js.
# 2. Prüft, dass im Funktionsteil keine festen Farben stehen (Konzept, Kapitel 8.5).
# 3. Führt die automatischen Tests aus.
# 4. Prüft, dass keine privaten Dateien hochgeladen werden (Konzept, Kapitel 10.5).
set -euo pipefail
cd "${0:A:h}/.."
export LC_ALL=C

# 1. Offline-Dateien. Nur diese Dateitypen, denn eine Datei, die online fehlt, legt die Offline-Funktion lahm.
typen=(-name '*.html' -o -name '*.webmanifest' -o -name '*.js' -o -name '*.css' -o -name '*.png' -o -name '*.svg' -o -name '*.avif' -o -name '*.woff2')
dateien=(${(f)"$(find index.html manifest.webmanifest app designs symbole -type f \( $typen \) | sort)"})
fremde=$(find app designs symbole -type f ! \( $typen -o -name '.DS_Store' \))
if [[ -n $fremde ]]; then
  print "$fremde\nFEHLER: Dieser Dateityp fehlt in der Offline-Liste. Er wäre ohne Internet nicht da."
  exit 1
fi
version=$(cat $dateien | shasum | cut -c1-7)
liste=$(mktemp)
{
  print "const VERSION = '$version';"
  print "const DATEIEN = ["
  for datei in $dateien; do print "  '$datei',"; done
  print "];"
} > $liste
neu=$(mktemp)
awk -v liste="$liste" '
  /^\/\/ ANFANG DATEILISTE/ { print; while ((getline zeile < liste) > 0) print zeile; aus = 1; next }
  /^\/\/ ENDE DATEILISTE/   { aus = 0 }
  !aus
' sw.js > $neu
cat $neu > sw.js
rm $liste $neu
print "Version $version, ${#dateien} Dateien für offline."

# 2. Feste Farben
if grep -rnE '#[0-9a-fA-F]{3,8}\b|(rgb|hsl)a?\(' app index.html; then
  print "FEHLER: Feste Farben im Funktionsteil. Sie gehören in den Ordner designs."
  exit 1
fi
print "Keine festen Farben im Funktionsteil."

# 3. Automatische Tests
protokoll=$(mktemp)
if ! node --test werkzeuge/tests/ > $protokoll 2>&1; then
  grep -E '^✖' $protokoll
  print "FEHLER: Tests nicht bestanden."
  exit 1
fi
print "$(grep -E '^ℹ pass' $protokoll | tr -dc 0-9) Tests bestanden."

# 4. Private Dateien. Ohne Antwort von Git ist nichts geprüft, dann darf hier nie „alles gut“ stehen.
nicht_geprueft() {
  print "FEHLER: Private Dateien nicht geprüft. $1\nBitte noch nicht hochladen."
  exit 1
}
if ! xcode-select -p >/dev/null 2>&1 || [[ ! -d .git ]]; then
  nicht_geprueft "Git fehlt, oder das Projekt ist noch nicht angelegt."
fi
if ! hochzuladen=$(git ls-files && git ls-files --others --exclude-standard); then
  nicht_geprueft "Git läuft nicht, die Meldung steht darüber."
fi
if [[ $hochzuladen != *index.html* ]]; then
  nicht_geprueft "Git kennt die Dateien der App nicht."
fi
if print -r -- $hochzuladen | grep -iE 'konzept|plan\.json|export|stand\.md|claude|\.(json|csv|pdf|zip|md)$'; then
  print "FEHLER: Diese Dateien dürfen nicht hochgeladen werden."
  exit 1
fi
print "Keine privaten Dateien dabei."
