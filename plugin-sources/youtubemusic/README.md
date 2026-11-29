# YouTube Music Metadata Plugin for Watchtower

A standalone Watchtower metadata plugin written in [Hetu Script](https://hetu.dev/)
that uses the undocumented "InnerTube" API to browse YouTube Music.

## Features
- **No account required:** search, albums, artists, playlists and tracks are
  read through the anonymous `WEB_REMIX` client.
- **Metadata only:** pair it with an audio-source plugin (for example the
  bundled YouTube Audio plugin) for playback.

## Build Instructions
This plugin compiles to `.smplug` bytecode which Watchtower natively understands.

To compile:
1. Ensure the Hetu compiler is installed (`dart pub global activate hetu_script_dev_tools`)
2. Run `make archive` (or manually compile `src/plugin.ht` and zip the contents).
3. Load the resulting `build/plugin.smplug` from the Watchtower Music Hub
   plugin marketplace or install it from a local file.

## Acknowledgements
- Powered by Hetu
- InnerTube logic adapted from `youtube_explode_dart` & `yt-dlp`
- Original plugin by Benisgo
