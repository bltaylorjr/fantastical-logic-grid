#!/bin/bash
# Copies one GitHub release from this repository to the public one, because
# nobody can download from a private repository (docs/PRIVATE-REPO.md).
#   bash scripts/mirror-release.sh <tag>
# Run by .github/workflows/public-copies.yml. Safe to run again: only files
# that are new or changed are uploaded.
# Needs GITHUB_REPOSITORY, GH_TOKEN (reads here), SITE_REPO and SITE_REPO_TOKEN.
set -euo pipefail
tag=$1
[ -n "${SITE_REPO_TOKEN:-}" ] || { echo "::error::Add the SITE_REPO_TOKEN secret (docs/PRIVATE-REPO.md)."; exit 1; }
[[ "$SITE_REPO" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] || { echo "::error::FLG_SITE_REPO must look like owner/name."; exit 1; }
there() { GH_TOKEN="$SITE_REPO_TOKEN" gh "$@" --repo "$SITE_REPO"; }

if ! gh release view "$tag" --repo "$GITHUB_REPOSITORY" >/dev/null 2>&1; then
  echo "::warning::$tag is not released in $GITHUB_REPOSITORY, so there is nothing to copy."; exit 0
fi
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/files"
gh release download "$tag" --repo "$GITHUB_REPOSITORY" --dir "$work/files"
rm -f "$work"/files/*.aab   # only Google Play takes this one; phones install the .apk

# The update file names its download by address; point it at the public copy.
if [ -f "$work/files/latest.json" ]; then
  sed -i "s#github.com/${GITHUB_REPOSITORY}/releases/download/#github.com/${SITE_REPO}/releases/download/#g" "$work/files/latest.json"
  grep -q "github.com/${SITE_REPO}/releases/download/" "$work/files/latest.json" || { echo "::error::latest.json of $tag has no download address to change."; exit 1; }
fi

title=$(gh release view "$tag" --repo "$GITHUB_REPOSITORY" --json name --jq .name)
notes=$(gh release view "$tag" --repo "$GITHUB_REPOSITORY" --json body --jq .body)
# Only the game's own versions may be "latest": the game's downloads and
# updates follow it, and the other apps must never take its place.
case "$tag" in v[0-9]*) latest=true ;; *) latest=false ;; esac
if ! there release view "$tag" >/dev/null 2>&1; then
  there release create "$tag" --target gh-pages --latest="$latest" --title "$title" --notes "$notes" \
    || { echo "::error::Could not make the release in $SITE_REPO. Run 'Publish web version' first: a release needs its gh-pages branch."; exit 1; }
elif [ "$latest" = false ]; then
  there release edit "$tag" --title "$title" --notes "$notes" --latest=false >/dev/null
fi

there release view "$tag" --json assets --jq '.assets[] | "\(.digest // "") \(.name)"' > "$work/have"
upload() {
  if grep -qxF "sha256:$(sha256sum "$1" | cut -d' ' -f1) $(basename "$1")" "$work/have"; then echo "$(basename "$1") is already there."; return; fi
  there release upload "$tag" "$1" --clobber
}
# latest.json last, so the updater never points at a file that is not there yet.
for f in "$work"/files/*; do [ "$(basename "$f")" = latest.json ] || upload "$f"; done
if [ -f "$work/files/latest.json" ]; then upload "$work/files/latest.json"; fi
echo "Copied $tag to https://github.com/$SITE_REPO/releases/tag/$tag"
