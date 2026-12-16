/**
 * AudioPlayer
 *
 * Lightweight helper around an HTMLAudioElement for widget use.
 * Responsibilities:
 *  - Load an audio source URL
 *  - Play / pause / stop (reset) controls
 *  - Optional looping
 *  - Volume clamped to the [0,1] range
 *  - Invoke a registered callback when playback ends
 *
 * Usage example:
 *  ```ts
 *  const player = new AudioPlayer('https://example.com/sound.mp3', 0.5)
 *  await player.play()
 *  player.setVolume(0.75)
 *  player.stop()
 *  ```
 */
export class AudioPlayer {
    public id: string = ''
    public fileId?: string
    public playing: boolean = false
    private audio: HTMLAudioElement
    private onEndCallback?: () => void

    /**
     * Create a new AudioPlayer.
     *
     * The instance owns the underlying HTMLAudioElement and should be disposed
     * via {@link destroy} when no longer needed.
     *
     * @param url Direct URL to the audio resource (must be supported by the browser).
     * @param volume Initial volume (0–1). Values outside the range are clamped. Defaults to 1.0.
     * @param id Optional identifier for the player instance.
     * @param fileId Optional file asset ID associated with the audio source.
     */
    constructor(url: string, volume: number = 1.0, id?: string, fileId?: string) {
        this.audio = new Audio(url)
        this.audio.volume = this.clampVolume(volume)
        if (fileId) this.fileId = fileId
        if (id) this.id = id

        // Bind the ended event
        this.audio.addEventListener('ended', () => {
            if (!this.playing) return
            this.playing = false
            if (!this.onEndCallback) return
            try {
                this.onEndCallback()
            } catch (error) {
                // Ensure widget does not crash if callback throws.
                console.error('Audio onEnd callback failed:', error)
            }
        })
    }

    /**
     * Get or set the playback volume.
     *
     * Volume is in the range 0–1. Values outside this range are clamped.
     */
    public get volume(): number {
        return this.audio.volume
    }

    /**
     * Set the playback volume.
     * Volume is in the range 0–1. Values outside this range are clamped.
     * @param value
     */
    public set volume(value: number) {
        this.setVolume(value)
    }

    /**
     * Get the audio source URL.
     */
    public get url(): string {
        return this.audio.src
    }

    /**
     * Get whether the audio is set to loop.
     */
    public get looping(): boolean {
        return this.audio.loop
    }

    /**
     * Get the total duration of the audio in seconds.
     */
    public get duration(): number {
        return this.audio.duration
    }

    /**
     * Get the current playback position in seconds.
     */
    public get position(): number {
        return this.audio.currentTime
    }

    /**
     * Parse a position value from either a number (seconds) or a text string.
     * @param position  Position in seconds.
     * @param textPosition Position in text format (e.g., "MM:SS" or "HH:MM:SS").
     * @returns Parsed position in seconds, or null if parsing fails.
     */
    public static getPosition(position: number | undefined, textPosition: string | undefined): number | null {
        if (position !== undefined && !isNaN(position)) {
            return position
        } else if (textPosition !== undefined) {
            // eg. 10:20:20 format
            const parts = textPosition.split(':').map((part) => parseFloat(part))
            if (parts.some((part) => isNaN(part))) return null
            let seconds = parts.pop() || 0
            if (parts.length > 0) {
                seconds += (parts.pop() || 0) * 60
            }
            if (parts.length > 0) {
                seconds += (parts.pop() || 0) * 3600
            }
            return seconds
        }
        return null
    }

    /**
     * Format a position value as text string.
     * @param position Position in seconds.
     * @param textPosition Position in text format (e.g., "MM:SS" or "HH:MM:SS").
     * @returns Formatted position string, or null if parsing fails.
     */
    public static getTextPosition(position: number | undefined, textPosition: string | undefined): string | null {
        const pos = AudioPlayer.getPosition(position, textPosition)
        if (pos === null) return null

        const hours = Math.floor(pos / 3600)
        const minutes = Math.floor((pos % 3600) / 60)
        const seconds = Math.floor(pos % 60)
        if (hours > 0) {
            return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
        } else {
            return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
        }
    }

    /**
     * Start playing the audio.
     *
     * If playback is blocked by the browser (for example, missing user
     * interaction), the method retries a few times before giving up.
     *
     * @param loop When true, audio loops continuously.
     * @returns Promise that resolves once a play attempt has completed.
     */
    public async play(loop: boolean = false): Promise<void> {
        this.audio.loop = loop
        this.playing = true

        const maxAttempts = 20

        const attemptPlay = async (attempt: number = 1): Promise<void> => {
            try {
                await this.audio.play()
            } catch (err: any) {
                if (err.name !== 'NotAllowedError') {
                    console.error('Audio playback failed:', err)
                    this.playing = false
                    return
                }
                if (attempt >= maxAttempts) {
                    console.warn('Playback blocked, giving up after', attempt, 'attempts')
                    this.playing = false
                    return
                }
                console.warn('Playback blocked, retrying...')
                await new Promise((resolve) => setTimeout(resolve, 250))
                if (!this.playing) return
                await attemptPlay(attempt + 1)
            }
        }

        await attemptPlay()
    }

    /**
     * Rewind playback position to the beginning without changing play state.
     */
    public rewind(): void {
        this.audio.currentTime = 0
    }

    /**
     * Stop playback and reset position to the beginning.
     *
     * After calling this, {@link playing} will be false.
     */
    public stop(): void {
        this.audio.pause()
        this.audio.currentTime = 0 // reset position

        this.playing = false
    }

    /**
     * Pause playback without resetting position.
     *
     * Updates {@link playing} to false so a subsequent play call resumes
     * from the current position instead of rewinding.
     */
    public pause(): void {
        this.audio.pause()
        this.playing = false
    }

    /**
     * Set the playback volume.
     *
     * @param volume Desired volume in range 0–1. Values are clamped.
     */
    public setVolume(volume: number): void {
        this.audio.volume = this.clampVolume(volume)
    }

    /**
     * Register a callback that fires when the audio finishes naturally.
     *
     * The callback is not invoked on manual {@link stop} or {@link pause}.
     * Passing a new callback replaces any previously registered one.
     *
     * @param callback Function to invoke on natural end of playback.
     */
    public registerOnEndCallback(callback: () => void): void {
        this.onEndCallback = callback
    }

    /**
     * Release resources associated with this player.
     *
     * After calling this method the instance should not be used again.
     * All further operations on this player are effectively no-ops.
     */
    public destroy(): void {
        this.playing = false
        this.onEndCallback = undefined
        try {
            this.audio.volume = 0
        } catch {}
        this.audio?.pause?.()
        try {
            this.audio.src = ''
            this.audio.load()
        } catch {}
    }

    /**
     * Seek to the given playback position.
     *
     * When the media metadata is not loaded yet the seek is deferred until the
     * duration is known, so resuming a freshly created player works as well.
     *
     * @param newPosition Position in seconds.
     */
    public setPosition(newPosition: number) {
        if (newPosition < 0) return

        if (this.audio.readyState === HTMLMediaElement.HAVE_NOTHING) {
            this.audio.addEventListener('loadedmetadata', () => this.setPosition(newPosition), { once: true })
            return
        }

        if (newPosition <= this.audio.duration) {
            this.audio.currentTime = newPosition
        }
    }

    /**
     * Clamp a volume value to the [0,1] interval.
     *
     * @param volume Arbitrary numeric volume.
     * @returns Volume restricted to valid range.
     * @private
     */
    private clampVolume(volume: number): number {
        return Math.min(1, Math.max(0, volume))
    }
}
