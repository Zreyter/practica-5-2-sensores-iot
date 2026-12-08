#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
command -v gh >/dev/null || { echo 'Instala GitHub CLI (gh) y ejecuta gh auth login.'; exit 1; }
gh auth status >/dev/null 2>&1 || { echo 'Ejecuta gh auth login en tu computadora y vuelve a ejecutar este script.'; exit 1; }
node --test tests/*.test.js
if [ ! -d .git ]; then
  git init -b main
  git add .
  git commit -m "Implementa laboratorio sensorial 5.2 independiente"
fi
# Detenerse si el código no está confirmado evita publicar archivos distintos de los revisados.
if [ -n "$(git status --porcelain)" ]; then
  echo 'Revisa los cambios y crea un commit antes de publicar.'; exit 1
fi
owner=$(gh api user --jq .login)
repo="$owner/practica-5-2-sensores-iot"
if ! git remote get-url origin >/dev/null 2>&1; then
  gh repo create "$repo" --public --source=. --remote=origin --push
else
  expected=$(git remote get-url origin)
  case "$expected" in
    "https://github.com/$repo.git"|"git@github.com:$repo.git") git push origin main;;
    *) echo 'Origen distinto del repositorio de sensores. Revisa git remote -v.'; exit 1;;
  esac
fi
if ! gh api "repos/$repo/pages" >/dev/null 2>&1; then
  gh api --method POST "repos/$repo/pages" -f 'source[branch]=main' -f 'source[path]=/'
fi
printf '\nRepositorio: https://github.com/%s\n' "$repo"
echo 'URL de Pages (puede estar construyéndose):'
gh api "repos/$repo/pages" --jq .html_url
