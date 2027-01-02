#!/usr/bin/env bash
# Compare le site en ligne au site préparé par scripts/build-site.cjs (dossier site/) et contrôle que les fonctions répondent.
# Lecture seule : aucune connexion Discord, aucun profil, aucun signalement.
# Usage : bash scripts/verifier-production.sh https://codexdutenno.vercel.app
set -uo pipefail
site="${1:?adresse du site attendue}"
essais="${ESSAIS:-12}"
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT

verifier() {
  local page code
  for page in index build simulateur; do
    curl -fsSL --max-time 20 "$site/$page" -o "$tmp" || { echo "$page : pas de réponse correcte"; return 1; }
    cmp -s "$tmp" "site/$page.html" || { echo "$page : version différente du dépôt"; return 1; }
  done
  curl -fsSL --max-time 20 "$site/fiche?id=item-1008" -o "$tmp" && grep -q '<div id="detail"><' "$tmp" || { echo "fiche : contenu absent de la réponse du serveur"; return 1; }
  for page in api/profile api/report-config; do
    code="$(curl -s --max-time 20 -o /dev/null -w '%{http_code}' "$site/$page")"
    [ "$code" = 200 ] || { echo "$page : réponse $code"; return 1; }
  done
  curl -s --max-time 20 "$site/api/profile" | grep -q '"loginAvailable":true' || { echo "connexion Discord non configurée"; return 1; }
}

for ((i = 1; i <= essais; i++)); do
  if verifier; then echo "Le site en ligne correspond au dépôt et les fonctions répondent."; exit 0; fi
  if ((i < essais)); then sleep 10; fi
done
echo "::error::Le site en ligne n'est pas conforme. Retour arrière : projet codexdutenno dans Vercel, Instant Rollback."
exit 1
