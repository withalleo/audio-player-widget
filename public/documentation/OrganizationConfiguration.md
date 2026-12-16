# Audio Player - Organization configuration guide

The Audio Player plays audio files and audio streams on a board. Its four settings set the defaults for new widgets: the starting list of audio sources, whether the playlist starts by itself, the default source type, and the default volume. Board owners can still change all of them in the widget's settings dialog.

See the [widget reference](README.md) for the full settings list and the [user help](help.md) for how the widget works for board owners.

## Configuration settings

### `DefaultAudioSources`

**Default**. The audio sources a new Audio Player starts with. Valid values: a list of up to 25 entries. The default is an empty list. Each entry needs a unique `id`, which the actions that use a source by ID rely on. Use `"type": "url"` with a `url` for a web address, or `"type": "file-asset"` with a `fileId` for a file on the board. File asset entries need the id of a file on the board, so for organization defaults use url entries. An optional `volume` from 0 to 1 sets the volume of an entry. Entries without `volume` play at full volume. Widgets that already have a saved list keep their list.

### `DefaultAutoPlay`

**Default**. Whether the playlist starts by itself. Valid values: `true` or `false`. The default is `false`. When `true`, the playlist starts each time the widget loads on a device, and again whenever the list of audio sources changes. Browsers may block sound until the user has interacted with the page. Widgets that already have a saved value keep it.

### `DefaultSourceType`

**Default**. The type that a new audio source starts with in the settings dialog. Valid values: `file-asset` (an audio file on the board) or `url` (a web address). The default is `file-asset`. Existing sources keep their type, and board owners can change it.

### `DefaultVolume`

**Default**. The volume used when no other volume is given: for new audio sources in the settings dialog, and for audio played by an action from a file or web address that is not in the list. Valid values: a number from 0 (silent) to 1 (full volume). The default is `0.5`. Existing sources keep their own volume. Entries in `DefaultAudioSources` without a `volume` play at full volume, not at this value.

## Example organization overrides

Set a quieter default volume and turn on autoplay for new audio players:

```json
{
    "widgets": {
        "com.withalleo": {
            "audio-player": {
                "data": {
                    "DefaultVolume": 0.3,
                    "DefaultAutoPlay": true
                }
            }
        }
    }
}
```

Make new audio sources start as web addresses instead of board files:

```json
{
    "widgets": {
        "com.withalleo": {
            "audio-player": {
                "data": {
                    "DefaultSourceType": "url"
                }
            }
        }
    }
}
```

Give new players a default playlist of two web addresses, with a unique `id` for each entry:

```json
{
    "widgets": {
        "com.withalleo": {
            "audio-player": {
                "data": {
                    "DefaultAudioSources": [
                        {
                            "id": "lobby-music",
                            "type": "url",
                            "url": "https://example.com/audio/lobby.mp3",
                            "volume": 0.4
                        },
                        {
                            "id": "chime",
                            "type": "url",
                            "url": "https://example.com/audio/chime.mp3",
                            "volume": 0.8
                        }
                    ]
                }
            }
        }
    }
}
```
