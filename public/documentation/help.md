The Audio Player plays audio files and audio streams on your board. You can build a playlist from several audio sources, and start, pause, or stop them with actions. You can add more than one Audio Player to a board, and each one has its own list.

## How to use

### Setting up the playlist

1. Add the Audio Player to your board. The settings dialog opens by itself a moment later.
2. Click **Add audio source** for each sound you want to play.
3. Choose the **Source**: **File Asset** for an audio file from your board, or **URL** for an audio file or stream from a web address.
4. Pick the file, or type the web address, and set the volume.
5. Put the entries in the order you want them played.
6. Save the settings.

### Starting the playlist automatically

Turn on **Start playlist automatically** if the playlist should start by itself. The playlist then starts each time the widget loads on a device, and again whenever the list of audio sources changes. If the browser does not allow sound yet, the widget tries again for a few seconds, then gives up on that source and moves on to the next one.

### Playing sound from actions

Use the actions listed below to start, pause, or stop audio from your action flows. For example, a slide change can start background music, and a button can play a sound effect.

### Limitations

- The list can hold up to 25 audio sources.
- Only the sound of a video file is played. The picture is not shown.
- Some web addresses block playback from other websites because of their security settings. If a URL does not play, upload the file to the board and use **File Asset** instead.
- Only formats that the browser can play will work.
- Changing the list of audio sources stops anything that is playing.
- If a source cannot be loaded, it is skipped in the playlist.

## Widget bar

The Audio Player adds no buttons, color pickers, or font selectors to the widget bar.

## Settings

The settings dialog opens by itself a moment after you add the Audio Player to the board.

### Audio sources

This is where you build the playlist. Click **Add audio source** to add an entry. You can add up to 25 entries and reorder them to set the playlist order. The sources play one after another, and after the last one the playlist starts again from the first. Each entry has these fields:

- **Source** - **File Asset** to use an audio file from the board, or **URL** to use an audio file or stream from a web address. **File Asset** is selected by default.
- **Audio file** - the file to play. Shown for **File Asset**, and required. You can choose audio files and video files. For a video file, only the sound is played.
- **Audio file or stream URL** - the web address to play. Shown for **URL**, and required.
- **Volume** - the volume of this source, from 0 (silent) to 1 (full volume), in steps of 0.05. The default is 0.5.

### Start playlist automatically

When this is on, the playlist starts by itself. It starts each time the widget loads on a device, and whenever the list of audio sources changes. Each device plays the sound on its own. This is off by default.

## Actions

### Triggers

#### Playback started

Fires when a sound starts playing. This includes each track of a playlist. Use it to react to the start of a sound, for example to show a status or to start another action.

- Parameters:
    - Audio file - the file that started playing (empty for URL sources)
    - Url - the web address of the audio
    - Position (seconds) - the position where playback started
    - Position (HH:MM:SS or MM:SS) - the same position as text
    - Duration (seconds) - the length of the audio
    - Duration (HH:MM:SS or MM:SS) - the same length as text
    - Volume - the volume of the audio, from 0 to 1
    - Looping - whether the audio loops

#### Playback ended

Fires when a sound reaches its end on its own. It does not fire when the sound is paused or stopped, and looping sound never reaches its end. For a playlist, it fires after each track.

- Parameters:
    - Audio file - the file that ended (empty for URL sources)
    - Url - the web address of the audio
    - Duration (seconds) - the length of the audio
    - Duration (HH:MM:SS or MM:SS) - the same length as text
    - Volume - the volume of the audio, from 0 to 1
    - Looping - whether the audio loops

#### Audio ends by ID

Same as **Playback ended**, but only for the audio source you choose in the action.

- Parameters:
    - Audio file - the audio source to watch, chosen from the list of sources
    - Url - the web address of the audio
    - Duration (seconds) - the length of the audio
    - Duration (HH:MM:SS or MM:SS) - the same length as text
    - Volume - the volume of the audio, from 0 to 1
    - Looping - whether the audio loops

#### Audio starts by ID

Same as **Playback started**, but only for the audio source you choose in the action.

- Parameters:
    - Audio file - the audio source to watch, chosen from the list of sources
    - Url - the web address of the audio
    - Position (seconds) - the position where playback started
    - Position (HH:MM:SS or MM:SS) - the same position as text
    - Duration (seconds) - the length of the audio
    - Duration (HH:MM:SS or MM:SS) - the same length as text
    - Volume - the volume of the audio, from 0 to 1
    - Looping - whether the audio loops

### Effects

#### Stop all audio

Stops all audio that is playing. The audio that was playing is remembered, so a **Play file** action without a file or URL can play it again from the beginning.

#### Play all audio as playlist

Starts the playlist from the first audio source. The sources play one after another, and the playlist repeats from the first source after the last one. If audio is already playing, use **Stop all audio** first, so that only the playlist plays.

#### Play file

Plays an audio file or a web address. If the file or address is one of the audio sources in the list, that source is used. Without a file or URL, it continues the audio that was paused or stopped last. Paused sound continues from its paused position, and stopped sound starts from the beginning. If nothing was paused or stopped yet, it uses the audio that is playing, or else the first audio source in the list.

- Parameters:
    - Audio file - the audio file to play
    - Url - the web address of the audio to play, used when no audio file is given
    - Position (seconds) - where to start, in seconds. If empty, the audio continues from its last position.
    - Position (HH:MM:SS or MM:SS) - the same position as text
    - Volume - the volume to use, from 0 to 1
    - Looping - repeat the audio until it is stopped
    - Pause audio - load the audio at the position, but keep it paused
    - Stop all other playing audio - stop the other audio before this one starts

#### Pause file

Pauses an audio file. If no audio file is given, all audio that is playing is paused. If nothing is playing, the audio that was played last is paused. A position moves the audio there before it pauses. The paused position is remembered.

- Parameters:
    - Audio file - the audio file to pause. If empty, the audio that is playing is paused.
    - Position (seconds) - move to this position before pausing
    - Position (HH:MM:SS or MM:SS) - the same position as text

#### Play audio by ID

Plays one of the audio sources in the list, chosen in the action. If it is paused, it continues from the paused position. If it is already playing, it starts again from the beginning, or from the position you give.

- Parameters:
    - Audio file - the audio source to play, chosen from the list of sources
    - Position (seconds) - where to start, in seconds
    - Position (HH:MM:SS or MM:SS) - the same position as text
    - Volume - the volume for this source, from 0 to 1. It stays until the widget reloads or the list of audio sources changes.
    - Looping - repeat the audio until it is stopped
    - Stop all other playing audio - stop the other audio before this one starts

#### Pause audio by ID

Pauses one audio source in the list, chosen in the action. Its paused position is remembered. With rewind turned on, the audio stops and goes back to the beginning instead.

- Parameters:
    - Audio file - the audio source to pause, chosen from the list of sources
    - Rewind to beginning (=stopping) - when on, the audio goes back to the beginning, so it is stopped
    - Stop all other playing audio - stop the other audio first

### Action flow values

#### Playing

Yes when any audio is playing, no otherwise.

#### Current audio file

The audio file that is playing. Empty when nothing is playing or the playing audio is a URL.

#### Current audio URL

The web address of the audio that is playing. Empty when nothing is playing.

#### Position (seconds)

The current position of the playing audio, in seconds. 0 when nothing is playing.

#### Duration (seconds)

The length of the playing audio, in seconds. 0 when nothing is playing or the length is not known yet.

#### Volume

The volume of the playing audio, from 0 to 1. 0 when nothing is playing.

## Tips

- To hear only one sound at a time, turn on **Stop all other playing audio** in the play actions, or use **Stop all audio** before you start the playlist.
- Long names are shortened in the action editor. Sources with the same file name get a number, so you can tell them apart.
