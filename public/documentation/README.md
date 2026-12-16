# Audio Player - _Alleo widget_

Play audio files in your board. Supports playlists and trigger-driven playback.

## Documentation

> [Help for users](./help.md) - opens using the Help button

- [OrganizationConfiguration](./OrganizationConfiguration.md)

## Information

| [](<>)           | [](<>)                              |
| ---------------- | ----------------------------------- |
| Icon             | ![Icon](.././assets/icon.png)       |
| Version          | `1.0.21`                            |
| Widget id        | `audio-player`                      |
| Author           | [Alleo](https://www.withalleo.com/) |
| Publisher id     | `com.withalleo`                     |
| Service          | Yes                                 |
| Multiple allowed | Yes                                 |

## Settings

### `DefaultAudioSources`

Default in configuration:

```json
[]
```

### `DefaultAutoPlay`

Default in configuration: `false`

### `DefaultSourceType`

Default in configuration: `file-asset`

### `DefaultVolume`

Default in configuration: `0.5`

## Scopes for shared settings

- `settings-dialog`
- `integrated-documentation`

## Changelog

### 1.0.2

- audio player: use audio file icon in the file selector
- audio player: retry if there is no sound play permission
- audio player: add option to play as a playlist, and to start autoplaying

### 1.0.3

- audio player: stop playing attempt when cancelling an unstarted playback attempt

### 1.0.5

- audio player: update description
- audio player: adjust defaults

### 1.0.6

- data connectors: update terminology
- audio player: add support for playing audio from video files
- audio player: allow reordering the audio files as a playlist
- audio player: support playing a file from action flows
- audio player: update description
- audio player: adjust defaults

### 1.0.7

- audio player: extend action flow support

### 1.0.8

- audio player: extend action flow support
- audio player: add option to stop all other audio when starting to play one

### 1.0.9

- slideshow importer: rename to Slide Background Creator
- audio player: fix issue with pausing a playing audio via action triggers
- audio player: fix issue with action triggers not properly marking entries due to id collision

### 1.0.10

- audio player: new preview video

### 1.0.11

- audio player: fix malformed settings dialog definition

### 1.0.13

- Audio widget dynamic source action rework and fixes, qr code enum action payload fix

### 1.0.14

- review widget tags and categories
- expose the widget's state for action flows

### 1.0.15

- audio player: refactor audio player to fix various issues with controlling playback status
- audio player: fix inconsistent naming conventions of action flow fields
- audio player: fix verbiage for rewind action label
- audio player: fix issue when a single audio source fails in a playlist (just move on to the next if possible)

### 1.0.18

- Make sure that the first initialization is not running multiple times
- adjust first-run trigger to wait (so automatically added widgets can cancel trigger)
- Configure optional UI actions when adding the widget
- Update widget help and documentation

### 1.0.19

- Add interface description for programmatic or agentic configuration
