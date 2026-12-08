#!/usr/bin/env bash
set -euo pipefail

# Setup unificado (local e nuvem) do pharmil-landingpage.
# Idempotente, não interativo e sem segredos hardcoded.

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CODEX_VERSION="0.174.0"
NPM_GLOBAL_PREFIX="$HOME/.npm-global"
NPM_GLOBAL_BIN="$NPM_GLOBAL_PREFIX/bin"
BASHRC="$HOME/.bashrc"

ensure_bashrc_line() {
  local line="$1"
  touch "$BASHRC"
  grep -qxF "$line" "$BASHRC" || printf '%s\n' "$line" >> "$BASHRC"
}

# Remove bloqueio de shell não interativo no ~/.bashrc (necessário para BASH_ENV na nuvem)
if [ -f "$BASHRC" ]; then
  sed -i '/case \$- in/,/esac/d' "$BASHRC" 2>/dev/null || true
fi

# Garante PATH do prefixo npm do usuário e heap de 4 GB para o typecheck/build do projeto
mkdir -p "$NPM_GLOBAL_BIN"
PATH_EXPORT='export PATH="$HOME/.npm-global/bin:$PATH"'
NODE_HEAP_EXPORT='case " ${NODE_OPTIONS:-} " in *"--max-old-space-size="*) ;; *) export NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--max-old-space-size=4096" ;; esac'
ensure_bashrc_line "$PATH_EXPORT"
ensure_bashrc_line "$NODE_HEAP_EXPORT"
export PATH="$NPM_GLOBAL_BIN:$PATH"
case " ${NODE_OPTIONS:-} " in
  *"--max-old-space-size="*) ;;
  *) export NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--max-old-space-size=4096" ;;
esac

# Autor de commit local do repositório
if git -C "$REPO_ROOT" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git -C "$REPO_ROOT" config --local user.name "doctordicas2025"
  git -C "$REPO_ROOT" config --local user.email "doctorminuto2025@gmail.com"
fi

# Instala dependências Node de forma idempotente sem sujar o package-lock.json entre SOs
LOCK_FILE="$REPO_ROOT/package-lock.json"
LOCK_STAMP="$REPO_ROOT/node_modules/.env-setup-lock.sha256"
LOCK_HASH="$(node -e "const fs=require('fs'),c=require('crypto');console.log(c.createHash('sha256').update(fs.readFileSync(process.argv[1])).digest('hex'))" "$LOCK_FILE")"

if [ ! -d "$REPO_ROOT/node_modules" ] || [ ! -f "$LOCK_STAMP" ] || [ "$(cat "$LOCK_STAMP")" != "$LOCK_HASH" ]; then
  LOCK_WAS_CLEAN=0
  if git -C "$REPO_ROOT" rev-parse --is-inside-work-tree >/dev/null 2>&1 && git -C "$REPO_ROOT" diff --quiet -- package-lock.json 2>/dev/null; then
    LOCK_WAS_CLEAN=1
  fi

  (cd "$REPO_ROOT" && npm install --no-audit --no-fund)

  if [ "$LOCK_WAS_CLEAN" -eq 1 ]; then
    git -C "$REPO_ROOT" checkout -- package-lock.json 2>/dev/null || true
  fi

  printf '%s\n' "$LOCK_HASH" > "$LOCK_STAMP"
fi

# Instala OpenAI Codex CLI em versão fixa (Apache-2.0, pacote oficial @openai/codex)
CURRENT_CODEX=""
if command -v codex >/dev/null 2>&1; then
  CURRENT_CODEX="$(codex --version 2>/dev/null || true)"
fi

if [ "$CURRENT_CODEX" != "codex-cli $CODEX_VERSION" ]; then
  npm install --prefix "$NPM_GLOBAL_PREFIX" -g "@openai/codex@${CODEX_VERSION}" --no-audit --no-fund
fi

# Se OPENAI_API_KEY estiver no ambiente, autentica o Codex automaticamente sem expor o segredo
if [ -n "${OPENAI_API_KEY:-}" ] && command -v codex >/dev/null 2>&1; then
  if ! codex login status >/dev/null 2>&1; then
    printenv OPENAI_API_KEY | codex login --with-api-key >/dev/null 2>&1 || true
  fi
fi

echo "env-setup: pronto (node $(node -v), $(codex --version 2>/dev/null || echo 'codex indisponivel'))"
