#!/bin/sh
set -eu
cd "$(git rev-parse --show-toplevel)"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
rev=$(git rev-parse HEAD)
git archive -o "$tmp/src.tar" "$rev" -- go.mod go.sum cmd internal sdk music_assistant_provider tests_home deploy
tar -xf "$tmp/src.tar" -C "$tmp"
cd "$tmp"
docker run --rm -v "$tmp:/src" -w /src -e CGO_ENABLED=0 golang:1.26 sh -ec '
  go test ./internal/homebridge/... ./internal/deezer
  go build -trimpath -ldflags="-s -w" -o opendeezer-home ./cmd/opendeezer-home
'
bridge="local/opendeezer-home:build-$rev"
ma="local/music-assistant-opendeezer:build-$rev"
for pair in "bridge $bridge" "music-assistant $ma"; do
  set -- $pair
  docker build --label "org.opencontainers.image.source=https://github.com/nyalmyr/OpenDeezer" --label "org.opencontainers.image.revision=$rev" -f "deploy/Dockerfile.$1" -t "$2" .
done
docker run --rm --network none --entrypoint /app/venv/bin/python -v "$tmp/tests_home:/tests:ro" -w /tests -e PYTHONDONTWRITEBYTECODE=1 -e PYTHONPATH=/app/venv/lib/python3.14/site-packages/music_assistant/providers:/tests "$ma" -m unittest discover -s /tests
docker tag "$bridge" local/opendeezer-home:0.4.2
docker tag "$ma" local/music-assistant-opendeezer:0.4.20
