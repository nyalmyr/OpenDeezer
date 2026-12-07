# OpenDeezer Home & Famille — provider bundle 0.4.20 / bridge 0.4.2

Community extension for **Music Assistant 2.10.9** and Home Assistant, built on [OpenDeezer](https://github.com/Cycl0o0/OpenDeezer). Experimental; not an official Music Assistant or Deezer integration. AGPL-3.0, preserving the upstream license and attribution.

## Install the current source

If a tested `family-…` build is listed under [Releases](https://github.com/nyalmyr/OpenDeezer/releases), download `images.tar.gz` and `SHA256SUMS` from the same release. Run `sha256sum -c SHA256SUMS && docker load -i images.tar.gz` on your Docker host. Otherwise build from source as follows.

On Linux x86-64, clone this repository, enter the checkout and run `sh deploy/build-family.sh` with Docker and Git installed. The script uses only committed files. It runs isolated tests before tagging either image. No Deezer account is required for the build.

The [Family Docker images workflow](https://github.com/nyalmyr/OpenDeezer/actions/workflows/family-images.yml) runs on relevant changes to main. Each successful build produces a release named `family-<12-character commit>`. Registry tags use that same commit suffix, for example `ghcr.io/nyalmyr/music-assistant-opendeezer:0.4.20-<commit>` and `ghcr.io/nyalmyr/opendeezer-home:0.4.2-<commit>`. Registry visibility is separate from release visibility. Use the portable archive if registry access is restricted.

Use [the Compose example](deploy/compose.example.yaml) after preparing the private files below. In Portainer leave **Re-pull image** off when deploying local images. A public Git repository alone does not supply a Docker registry. To move the images between hosts, use `docker save local/opendeezer-home:0.4.2 local/music-assistant-opendeezer:0.4.20 | gzip > family-images.tar.gz` and `docker load -i family-images.tar.gz` on the destination. Back up data separately. Never publish private volumes.

This revision adds playlist name matching, mix diversity limits, playback group extension and track fallback. The public card reads Home Assistant floors dynamically. An optional `floors` list of objects with `name` and `rooms` can override the layout. Keep household-specific mappings in your private dashboard.

## What it does

- One private Deezer profile per household member, with separate personal libraries.
- Weighted household mixes: choose participants, their relative weights, an approximate duration and two successive moods. Shared artists, explicit likes and artist diversity influence the selection; tracks are deduplicated. Every selection explains its choices.
- Local like / dislike / ban / clear-feedback preferences. A ban by any participant vetoes that track in new mixes.
- A French management page at **`/opendeezer-family/`**, authenticated by Music Assistant's own login. Saved mixes, account reconnection/removal, sanitized diagnostics.
- Native Music Assistant playback, queue transfer and compatible speaker grouping. Resume the previous personal queue if still identifiable, otherwise restart the saved selection.
- Native Music Assistant **Party** mode: temporary guest access, track proposals and boosts, rate limits and duplicate prevention. Guest access stays off until explicitly opened.
- Bounded metadata caching; timing diagnostics distinguish metadata preparation from an audible playback measurement.
- No browser extension is required by the current interface. Enrollment uses the native MA provider form and a privately entered ARL. A regular web popup cannot read a Deezer session cookie; see ACCOUNT_SETUP.md.
- Native HA scripts for mixes, feedback, transfer, real personal Flow, strict account-specific playlists and saved shortcuts. The dashboard bridge script is not exposed to Assist. No paid LLM is required by this extension.

## New in 0.4

- A shared tablet-oriented card runs directly inside Home Assistant or the MA family page. Transport, volume, per-person Flow, library browsing and editable shortcut buttons share one interface.
- Presets can contain a stored weighted mix, a live Deezer playlist reference or personal Flow. Playlist references refresh their contents at playback; mix presets preserve a local selection, independent of temporary previews. These do not create playlists in the Deezer account.
- Named-person playback resolves only that account. A saved playlist shortcut may define a local alias and a source title; ambiguous searches fail without falling back to another family member. Explicit catalog IDs can be saved after access is checked.
- Flow requests actual Deezer recommendations and refills near the end of its own queue. Replacing or changing the queue cancels refill; an error stops refill rather than retrying indefinitely. Runtime refill tracking does not survive an MA restart.

### Install the Home Assistant card

Copy `music_assistant_provider/opendeezer_family/web/family-card.js` to `/config/www/opendeezer/family-card.js` and register `/local/opendeezer/family-card.js?v=0.4.20` as a module resource. Add a panel view with `type: custom:opendeezer-family-card`; set `default_player` to a real MA player ID and `players` to a mapping of MA IDs to HA media_player entities. The card calls `script.opendeezer_interface`; the MA token stays on the HA server. Reload the browser after updating.

An optional second HA panel view can embed the existing MA URL as an iframe for full library/settings access. Its session is separate from HA. LAN HTTP was verified; remote HTTPS requires a compatible HTTPS endpoint to avoid mixed content. The primary card needs no direct browser connection to MA.

The simplified card currently exposes daily playback, shortcuts and account status. Advanced feedback, explanation, transfer and Party operations remain available through the existing API/scripts; the new card does not claim to expose every advanced control. Account enrollment/reconnection remains in the native provider settings.

## Limits that matter

The DJ uses **playlist names and explicit preferences**, not audio analysis or a claimed understanding of a song's energy. If a participant has no matching playlist, it reports that limitation and uses that person's general library. There is no promise of acoustic transitions or exact duration. The catalog is bounded to 30 playlists, 500 tracks per fetched playlist and 5,000 distinct tracks per profile; metadata refresh is about 15 minutes.

Feedback is local and does not write likes/history to Deezer. Full-track availability depends on the upstream API and the account; unavailable full streams fail explicitly instead of silently playing a preview. No guaranteed simultaneous-stream allowance or higher quality entitlement is added. The bridge uses normal MP3 quality. Music Assistant owns audio buffering, queues and multiroom synchronization. Transfer/seek accuracy depends on the player and stream. Multiroom audio and simultaneous independent-account streams require real equipment testing.

## Build and deployment

Tested with Python 3.14 / MA models 1.1.205 and the MA 2.10.9 base pinned in `deploy/Dockerfile.music-assistant`. A later MA release can change provider/setup APIs: test before upgrading. Build from this branch, not an upstream release archive.

```sh
sh deploy/build-family.sh
```

For ARM64, select `GOARCH=arm64` and a compatible base image. Only AMD64 has been deployed for this version.

1. Back up the existing MA data directory and Compose definition. Preserve the existing MA volume/path; do not create a second empty installation by accident.
2. Prepare `/srv/opendeezer/config`, `/srv/opendeezer/managed`, `/srv/opendeezer/admin` outside the repository. `config` and `managed`: UID/GID65532, directories0700, credential files0600. `admin`: traversable by the MA container and bridge; token file root:65532 mode0440, directory0750. Never expose these paths as web content.
3. Copy `deploy/config.example.json` into the private config directory. Set the first profile's ID/label and separate ARL/token file paths. Generate independent random profile and admin tokens (at least32 characters). The initial profile is required for bootstrap. Enter secrets privately, not in a command history, chat, issue or Compose environment variable.
4. Adapt `deploy/compose.example.yaml` to your existing paths and stack. Both containers use host networking on the same trusted Linux host, so the bridge stays on loopback8731. No bridge port is published. Both read the admin secret; only the bridge writes managed profiles.
5. Recreate **only these two services** with the new images. A full-stack redeploy is unnecessary. Keep old images and backups for rollback.
6. In Music Assistant, add **OpenDeezer Home** under music sources for the initial account (the enrollment flow recognizes the existing profile), then **OpenDeezer Famille** under plugins. The latter exposes `/opendeezer-family/` on the existing MA web port. Sign in with an existing MA administrator to manage accounts.
7. Add further members with the native provider form. The original static config stays compatible; managed reconnect/revocation overrides take precedence.

The page itself is public static HTML, but all family data and commands require MA authentication and scopes. Account management requires `config.providers.write`. Pair submission alone is unauthenticated but requires an unguessable, short-lived, single-use ticket previously created by an administrator. Only an ARL is sent to the private bridge, not a Deezer password. Use HTTPS if traffic crosses an untrusted network. This is not a hosted multi-tenant service: MA users in the same household can access household mix/preferences data according to their MA role.

## Home Assistant

Use the native `rest_command` integration and scripts in `deploy/home_assistant/`; no new HA custom integration is needed.

1. Create a dedicated **non-administrator** MA user for voice control and a long-lived token for it. Store `Bearer <token>` as `opendeezer_voice_authorization` in HA `secrets.yaml`. Tokens expire according to MA policy (one year in tested MA); renew if authentication stops working.
2. Install `rest_commands.yaml` as `/config/opendeezer_rest_commands.yaml`; merge `rest_command: !include opendeezer_rest_commands.yaml` into your configuration without overwriting existing commands. Replace localhost8095 if MA is on another host.
3. Import each entry of `scripts.json` using HA's script configuration API/editor. Preserve existing scripts. Expose the voice-facing scripts to Assist, excluding opendeezer_interface; a conversational agent with tool support is needed for natural free-form requests with fields.
4. Validate HA configuration. On first installation, HA must be restarted to load `rest_command`; later edits can use `rest_command.reload`.
5. Instruct the voice agent to call the mixed-playback script once with the named participants; no extra search is required. Use the profile-list script only for ambiguity. Visible playback actions need no spoken confirmation after success. **If the result contains `error` or `success:false`, explain the error instead.** Never infer a person's identity from voice.

Examples (replace names/rooms): “Mélange les goûts d'Alice et Bob dans le salon”, “Reprends la musique d'Alice”, “Bob aime ce morceau”, “Pourquoi ce morceau ?”. Selection is explicit, not biometric recognition. The UI offers adjustable weights; the voice script accepts a `poids` dictionary when the user explicitly requests weights.

## Tests and recovery

```sh
go test ./internal/homebridge/...
PYTHONPATH=music_assistant_provider:tests_home python -m unittest discover -s tests_home
```

Run Python tests in the exact installed MA virtual environment; HTTP fixtures are simulated and do not need any account. Tests cover isolation, enrollment, same-identity reconnect, persistent revocation, mixer fairness/bans/deduplication, preferences, ticket handling and scope registration. They are not a real microphone or multiroom benchmark.

Before replacing MA, snapshot the current queue and do not restore it over a newer user selection. On rollback restore the previous image tags; the 0.3 family state is separate from the music library. Back up private gateway config/managed files and MA data with restricted permissions. Never attach those backups to an issue. The family page's diagnostic export deliberately excludes account names, identifiers, ARLs, tokens and track history.

The source of these extensions is this repository. Report reproducible issues without private data and identify MA version, provider version and the failing operation. No automatic update or paid service activation is performed by this module.
