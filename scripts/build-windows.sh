#!/usr/bin/env bash
# Builds out/Combfall.exe from the built game page. Usage: build-windows.sh [page.html]
set -euo pipefail

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
page=${1:-$root/dist/index.html}
if [[ ! -s $page ]]; then
  echo "build-windows: $page is missing or empty. Run 'npm run build' first, or pass the page's path." >&2
  exit 1
fi

mkdir -p "$root/windows/web" "$root/out"
cp -- "$page" "$root/windows/web/index.html"
cd "$root/windows"

# Icon, manifest and version info; go build links any .syso file it finds here.
trap 'rm -f rsrc_windows_amd64.syso' EXIT
env -u GOOS -u GOARCH go run github.com/tc-hib/go-winres@v0.3.3 make \
  --in winres/winres.json --out rsrc --arch amd64

GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build \
  -trimpath -buildvcs=false -tags desktop,production -ldflags "-s -w -H windowsgui" \
  -o "$root/out/Combfall.exe" .

echo "build-windows: wrote $root/out/Combfall.exe"
