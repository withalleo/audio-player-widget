import 'alleo/service'
import {
    ActionFlowInputOutputData,
    ActionFlowState,
    ActionSocketDataType,
    AlleoWidget,
    AnalyticsHelper,
    ExtendedFormlyFieldConfig,
    FileSystemNodeClassifier,
    randomInt,
    SettingsDialogHelper,
    SharedVariable,
    simpleHash,
    WidgetSettings,
    HelpButtonHelper,
} from '@withalleo/alleo-widget'
import { AudioPlayer } from './AudioPlayer'

/**
 * Supported audio source types for the audio player widget.
 */
enum AudioSourceType {
    /** A file uploaded to the board and referenced by a file asset ID. */
    FileAsset = 'file-asset',
    /** A direct URL to an audio file or stream. */
    Url = 'url',
}

/**
 * Configuration for a single audio source managed by the widget.
 */
type AudioSource = {
    /** Type of source (file asset or URL). */
    type: AudioSourceType
    /**
     * Stable identifier used to reference this source from actions
     * and internal player management.
     */
    id: string
    /** File asset identifier when {@link type} is {@link AudioSourceType.FileAsset}. */
    fileId?: string
    /** Direct URL when {@link type} is {@link AudioSourceType.Url}. */
    url?: string
    /**
     * Volume level from 0 to 1.
     * If omitted, defaults to 1 (full volume).
     */
    volume?: number
}

/**
 * Alleo widget that manages one or more {@link AudioPlayer} instances and
 * exposes actions to play or stop individual sources or a playlist.
 *
 * It wires widget settings to shared variables and configures
 * {@link haptic.actionTriggers} and {@link haptic.actionEffects}
 * for controlling audio playback.
 */
class AudioPlayerWidget extends AlleoWidget<typeof AudioPlayerWidget.defaultSharedVariables> {
    private static defaultSharedVariables = {
        sources: <AudioSource[]>WidgetSettings.settings.DefaultAudioSources || [],
        autoStart: <boolean>!!WidgetSettings.settings.DefaultAutoPlay,
    }

    private players: AudioPlayer[] = []

    /**
     * The audio that was paused or stopped last, together with the position it was left at.
     *
     * Used by the parameterless play actions to continue the same file from the same position.
     */
    private lastPlaybackState: { playerId: string; fileId?: string; url?: string; position: number } | null = null

    private settingsDialog: SettingsDialogHelper

    /**
     * Creates a new audio player widget, initializes the settings dialog
     * and sets up players based on the current shared settings.
     */
    constructor() {
        super(AudioPlayerWidget.defaultSharedVariables)

        this.settingsDialog = new SettingsDialogHelper({
            fields: this.dialogFields,
        })

        this.initializeActionFlowState()
        this.initialize()

        new SharedVariable.observer('sources', () => this.initialize())

        this.settingsDialog.addSettingsToWidgetObjectSettings()
        new HelpButtonHelper()
    }

    public override justCreatedOptionalUI() {
        this.settingsDialog.openSettingsDialog()
    }

    /**
     * Formly configuration for the widget settings dialog.
     *
     * @returns Array of field configurations for audio sources and autoplay.
     */
    private get dialogFields(): ExtendedFormlyFieldConfig[] {
        return [
            {
                key: 'sources',
                type: 'array',
                defaultValue: this.shared.sources,
                props: {
                    addText: 'Add audio source',
                    label: 'Audio sources',
                    minItems: 0,
                    maxItems: 25,
                    allowReordering: true,
                },
                fieldArray: {
                    fieldGroup: [
                        {
                            key: 'id',
                            type: 'input',
                            defaultValue: '',
                            hide: true,
                            props: {
                                label: 'ID',
                                readonly: true,
                            },
                            hooks: {
                                onInit: (field) => {
                                    if (field?.formControl?.value) return

                                    field.formControl?.setValue('audio-' + haptic.utils.uuidv4() + '-' + randomInt(1, 1_000_000_000))
                                },
                            },
                        },
                        {
                            key: 'type',
                            type: 'select',
                            defaultValue: WidgetSettings.settings.DefaultSourceType || AudioSourceType.FileAsset,
                            props: {
                                label: 'Source',
                                options: [
                                    { label: 'File Asset', value: AudioSourceType.FileAsset },
                                    { label: 'URL', value: AudioSourceType.Url },
                                ],
                            },
                        },
                        {
                            key: 'fileId',
                            type: 'file',
                            props: {
                                label: 'Audio file',
                                showThumbnail: false,
                                icon: 'audio_file',
                                required: true,
                                fileTypes: [FileSystemNodeClassifier.Audio, FileSystemNodeClassifier.Video],
                            },
                            expressions: {
                                hide: (model) => model.parent?.model?.['type'] !== AudioSourceType.FileAsset,
                            },
                        },
                        {
                            key: 'url',
                            type: 'input',
                            props: {
                                label: 'Audio file or stream URL',
                                description: 'Playing audio might be restricted due to security (CORS) policies.',
                                required: true,
                            },
                            expressions: {
                                hide: (model) => model.parent?.model?.['type'] !== AudioSourceType.Url,
                            },
                        },

                        {
                            template: '<br /><h5>Volume</h5>',
                        },
                        {
                            key: 'volume',
                            type: 'slider',
                            defaultValue: WidgetSettings.settings.DefaultVolume ?? 1,
                            props: {
                                label: 'Volume',
                                min: 0,
                                max: 1,
                                step: 0.05,
                                discrete: true,
                            },
                        },
                    ],
                },
            },
            {
                key: 'autoStart',
                type: 'checkbox',
                defaultValue: this.shared.autoStart,
                props: {
                    label: 'Start playlist automatically',
                },
            },
        ]
    }

    private get actionFileIdField() {
        return {
            fileId: {
                type: ActionSocketDataType.FileId,
                label: 'Audio file',
            },
        } as const satisfies ActionFlowInputOutputData
    }

    private get actionUrlField() {
        return {
            url: {
                type: ActionSocketDataType.Text,
                label: 'Url',
            },
        } as const satisfies ActionFlowInputOutputData
    }

    private get actionSourceIdentifyingOutputFields() {
        return {
            ...this.actionFileIdField,
            ...this.actionUrlField,
        } as const satisfies ActionFlowInputOutputData
    }

    private get actionPositionFields() {
        return {
            position: {
                type: ActionSocketDataType.Number,
                label: 'Position (seconds)',
            },
            textPosition: {
                type: ActionSocketDataType.Text,
                label: 'Position (HH:MM:SS or MM:SS)',
            },
        } as const satisfies ActionFlowInputOutputData
    }

    private get actionDurationFields() {
        return {
            duration: {
                type: ActionSocketDataType.Number,
                label: 'Duration (seconds)',
            },
            textDuration: {
                type: ActionSocketDataType.Text,
                label: 'Duration (HH:MM:SS or MM:SS)',
            },
        } as const satisfies ActionFlowInputOutputData
    }

    private get actionCommonPlaybackFields() {
        return {
            volume: {
                type: ActionSocketDataType.Number,
                label: 'Volume',
            },
            loop: {
                type: ActionSocketDataType.Boolean,
                label: 'Looping',
            },
        } as const satisfies ActionFlowInputOutputData
    }

    private get actionStopOthersField() {
        return {
            stopOthers: {
                type: ActionSocketDataType.Boolean,
                label: 'Stop all other playing audio',
            },
        } as const satisfies ActionFlowInputOutputData
    }

    private get actionRewindField() {
        return {
            rewind: {
                type: ActionSocketDataType.Boolean,
                label: 'Rewind to beginning (=stopping)',
            },
        } as const satisfies ActionFlowInputOutputData
    }

    private get actionPausedField() {
        return {
            paused: {
                type: ActionSocketDataType.Boolean,
                label: 'Pause audio',
            },
        } as const satisfies ActionFlowInputOutputData
    }

    /**
     * The player belonging to the last remembered playback state.
     *
     * Falls back to the currently playing player and then to the first configured
     * source, so the play and pause actions also work before anything was paused.
     */
    private get lastPlaybackPlayer(): AudioPlayer | undefined {
        const state = this.lastPlaybackState
        const rememberedPlayer =
            this.players.find((player) => player.id === state?.playerId) ??
            this.players.find((player) => !!state?.fileId && player.fileId === state.fileId)

        return rememberedPlayer ?? this.players.find((player) => player.playing) ?? this.players[0]
    }

    /**
     * Shorten a label to keep the action editor readable.
     *
     * @param label Label to shorten.
     * @returns The label truncated to 30 characters, or `unknown` when empty.
     */
    private static shortenLabel(label?: string): string {
        if (!label) return 'unknown'

        return label.length > 30 ? label.slice(0, 29) + '\u2026' : label
    }

    /**
     * Play a configured audio source by its id.
     *
     * If the source is already playing it is rewound before playing again.
     * The playback started triggers only fire once the playback actually started.
     *
     * @param id Identifier of the audio source to play.
     * @param loop When true, the audio will loop continuously (default: false).
     * @param position Position to start from in seconds, or `null` to keep the current one.
     */
    public async play(id: string, loop: boolean = false, position: number | null = null): Promise<void> {
        AnalyticsHelper.debug('play', { id, loop, position })
        const player = this.players.find((p) => p.id === id)

        if (!player) {
            AnalyticsHelper.error('No audio player found with ID', { id })
            return
        }

        if (player.playing) player.rewind()
        if (position !== null) player.setPosition(position)

        await player.play(loop)
        if (!player.playing) {
            AnalyticsHelper.debug('play: the playback did not start', { id })
            return
        }

        this.triggerPlaybackStarted(player, loop)
    }

    /**
     * Stop a configured audio source by its id.
     *
     * @param id Identifier of the audio source to stop.
     */
    public stop(id: string): void {
        AnalyticsHelper.debug('stop', { id })
        const player = this.players.find((p) => p.id === id)
        if (!player) {
            AnalyticsHelper.error('No audio player found with ID', { id })
            return
        }
        player.stop()
        this.rememberPlaybackState(player)
    }

    /**
     * Clean up when the widget is destroyed by stopping all players
     * and delegating to the base widget destroy implementation.
     */
    public override destroy(): void | Promise<void> {
        this.destroyPlayers()
        return super.destroy()
    }

    /**
     * Register the action triggers and action effects of the widget.
     *
     * Called after every settings change, so the audio source selectors stay in sync.
     */
    protected async updateActions(): Promise<void> {
        AnalyticsHelper.debug('updateActions', { sources: this.shared.sources })

        const sourceIdField = {
            sourceId: {
                type: ActionSocketDataType.Enum,
                label: 'Audio file',
                data: {
                    enumType: await this.buildSourceEnum(),
                },
            },
        } as const

        haptic.actionTriggers = [
            {
                label: 'Playback started',
                id: 'widget-audio-player-audio-started',
                outputData: {
                    ...this.actionSourceIdentifyingOutputFields,
                    ...this.actionPositionFields,
                    ...this.actionDurationFields,
                    ...this.actionCommonPlaybackFields,
                },
            },
            {
                label: 'Playback ended',
                id: 'widget-audio-player-audio-ended',
                outputData: {
                    ...this.actionSourceIdentifyingOutputFields,
                    ...this.actionDurationFields,
                    ...this.actionCommonPlaybackFields,
                },
            },
            {
                id: 'widget-audio-player-audio-ended-by-id',
                label: `Audio ends by ID`,
                inputData: sourceIdField,
                settingsFilterPredicate: (data: { sourceId?: string }, settings: { sourceId?: string }) => {
                    if (!settings.sourceId || !data.sourceId) return false

                    return data.sourceId === settings.sourceId
                },
                outputData: {
                    ...this.actionSourceIdentifyingOutputFields,
                    ...this.actionDurationFields,
                    ...this.actionCommonPlaybackFields,
                },
            },
            {
                id: 'widget-audio-player-audio-started-by-id',
                label: `Audio starts by ID`,
                inputData: sourceIdField,
                settingsFilterPredicate: (data: { sourceId?: string }, settings: { sourceId?: string }) => {
                    if (!settings.sourceId || !data.sourceId) return false

                    return data.sourceId === settings.sourceId
                },
                outputData: {
                    ...this.actionSourceIdentifyingOutputFields,
                    ...this.actionPositionFields,
                    ...this.actionDurationFields,
                    ...this.actionCommonPlaybackFields,
                },
            },
        ]

        haptic.actionEffects = [
            {
                label: 'Stop all audio',
                id: 'widget-audio-player-stop-all-audio',
                callback: () => this.stopAllPlayers(),
            },
            {
                label: 'Play all audio as playlist',
                id: 'widget-audio-player-play-all-audio-as-playlist',
                callback: () => this.playAsPlaylist(),
            },
            {
                label: 'Play file',
                id: 'widget-audio-player-play-file',
                callback: (data) => this.playFileFromActionEffect(data),
                inputData: {
                    ...this.actionFileIdField,
                    ...this.actionUrlField,
                    ...this.actionPositionFields,
                    ...this.actionCommonPlaybackFields,
                    ...this.actionPausedField,
                    ...this.actionStopOthersField,
                },
            },
            {
                label: 'Pause file',
                id: 'widget-audio-player-pause-file',
                callback: (data) => this.pauseFileFromActionEffect(data),
                inputData: {
                    ...this.actionFileIdField,
                    ...this.actionPositionFields,
                },
            },
            {
                id: 'widget-audio-player-play-audio-by-id',
                label: `Play audio by ID`,
                callback: (data) => this.playSourceFromActionEffect(data),
                inputData: {
                    ...sourceIdField,
                    ...this.actionPositionFields,
                    ...this.actionCommonPlaybackFields,
                    ...this.actionStopOthersField,
                },
            },
            {
                id: 'widget-audio-player-stop-audio-by-id',
                label: `Pause audio by ID`,
                callback: (data) => this.pauseSourceFromActionEffect(data),
                inputData: {
                    ...sourceIdField,
                    ...this.actionRewindField,
                    ...this.actionStopOthersField,
                },
            },
        ]

        AnalyticsHelper.debug('updateActions', { actionTriggers: haptic.actionTriggers, actionEffects: haptic.actionEffects })
    }

    /**
     * Emit the playback started triggers of a player that started playing.
     *
     * @param player Player that started playing.
     * @param loop Whether the audio plays in looping mode.
     */
    private triggerPlaybackStarted(player: AudioPlayer, loop: boolean): void {
        const triggerActionOutput = {
            fileId: player.fileId,
            url: player.url,
            volume: player.volume,
            position: player.position,
            textPosition: AudioPlayer.getTextPosition(player.position, undefined),
            duration: player.duration,
            textDuration: AudioPlayer.getTextPosition(player.duration, undefined),
            loop,
        }

        haptic.triggerAction('widget-audio-player-audio-started-by-id', triggerActionOutput, { sourceId: player.id })
        haptic.triggerAction('widget-audio-player-audio-started', triggerActionOutput)
    }

    /**
     * Emit the playback ended triggers of a player and forget its remembered
     * position, so a parameterless play action restarts it from the beginning.
     *
     * @param player Player that reached the end of its audio.
     */
    private onPlayerPlaybackEnded(player: AudioPlayer): void {
        const triggerActionEndOutput = {
            fileId: player.fileId,
            url: player.url,
            volume: player.volume,
            duration: player.duration,
            textDuration: AudioPlayer.getTextPosition(player.duration, undefined),
            loop: player.looping,
        }

        haptic.triggerAction('widget-audio-player-audio-ended-by-id', triggerActionEndOutput, { sourceId: player.id })
        haptic.triggerAction('widget-audio-player-audio-ended', triggerActionEndOutput)
        this.resetRememberedPosition(player)
    }

    /**
     * Stop every player and remember the audio that was playing, so a
     * parameterless play action can restart it.
     */
    private stopAllPlayers(): void {
        this.stopOtherPlayers()
    }

    /**
     * Stop every player except the given one, remembering the audio that was playing.
     *
     * @param exceptPlayer Player that should keep playing.
     */
    private stopOtherPlayers(exceptPlayer?: AudioPlayer): void {
        const playingPlayer = this.players.find((player) => player.playing && player.id !== exceptPlayer?.id)

        for (const player of this.players) {
            if (player.id === exceptPlayer?.id) continue
            player.stop()
        }

        if (playingPlayer) this.rememberPlaybackState(playingPlayer)
    }

    /**
     * Pause a player and remember its file and position for later resuming.
     *
     * @param player Player to pause.
     */
    private pausePlayer(player: AudioPlayer): void {
        player.pause()
        this.rememberPlaybackState(player)
    }

    /**
     * Store the file and the current position of the given player as the last playback state.
     *
     * @param player Player whose playback state should be remembered.
     */
    private rememberPlaybackState(player: AudioPlayer): void {
        this.lastPlaybackState = {
            playerId: player.id,
            fileId: player.fileId,
            url: player.url,
            position: Number.isFinite(player.position) ? player.position : 0,
        }
        AnalyticsHelper.debug('rememberPlaybackState', this.lastPlaybackState)
    }

    private initializeActionFlowState(): void {
        const playingPlayer = (): AudioPlayer | undefined => this.players.find((player) => player.playing)
        const toFiniteNumber = (value: number | undefined): number => (Number.isFinite(value) ? value : 0)

        ActionFlowState.set([
            {
                label: 'Playing',
                type: ActionSocketDataType.Boolean,
                valueFunction: () => this.players.some((player) => player.playing),
            },
            {
                label: 'Current audio file',
                type: ActionSocketDataType.FileId,
                valueFunction: () => playingPlayer()?.fileId ?? '',
            },
            {
                label: 'Current audio URL',
                type: ActionSocketDataType.Text,
                valueFunction: () => playingPlayer()?.url ?? '',
            },
            {
                label: 'Position (seconds)',
                type: ActionSocketDataType.Number,
                valueFunction: () => toFiniteNumber(playingPlayer()?.position),
            },
            {
                label: 'Duration (seconds)',
                type: ActionSocketDataType.Number,
                valueFunction: () => toFiniteNumber(playingPlayer()?.duration),
            },
            {
                label: 'Volume',
                type: ActionSocketDataType.Number,
                valueFunction: () => toFiniteNumber(playingPlayer()?.volume),
            },
        ])
    }

    /**
     * Destroy all audio players, stop playback and free resources.
     */
    private destroyPlayers(): void {
        for (const player of this.players) player.destroy()
        this.players = []
    }

    /**
     * (Re)initialize the widget after settings change.
     *
     * Disposes existing players, recreates them from shared sources and
     * wires up haptic action triggers and effects.
     *
     * If autoplay is enabled, starts the playlist automatically.
     */
    private async initialize(): Promise<void> {
        AnalyticsHelper.debug('initialize', { sources: this.shared.sources })
        this.destroyPlayers()

        this.players = await this.createPlayers()
        await this.updateActions()

        if (this.shared.autoStart) this.playAsPlaylist()
    }

    /**
     * Create a player for every configured audio source and wire its end triggers.
     *
     * @returns The created players, skipping sources that could not be loaded.
     */
    private async createPlayers(): Promise<AudioPlayer[]> {
        const players: AudioPlayer[] = []

        for (const source of this.shared.sources) {
            const player = await this.createNewPlayer(source)
            if (!player) continue

            players.push(player)
            player.registerOnEndCallback(() => this.onPlayerPlaybackEnded(player))
        }

        return players
    }

    /**
     * Build the source selector options of the "by ID" actions.
     *
     * Labels are shortened and de-duplicated, so sources sharing a file name stay selectable.
     *
     * @returns Map of the displayed label to the source id.
     */
    private async buildSourceEnum(): Promise<Record<string, string>> {
        const labels = await Promise.all(this.shared.sources.map(async (source) => [source.id, await this.getSourceLabel(source)]))

        const enumType: Record<string, string> = {}
        for (const [id, label] of labels) {
            let uniqueLabel = label
            let duplicateCount = 1
            while (uniqueLabel in enumType) uniqueLabel = `${label} (${++duplicateCount})`
            enumType[uniqueLabel] = id
        }

        return enumType
    }

    /**
     * Human readable label of an audio source.
     *
     * @param source Audio source to describe.
     * @returns The file name or url of the source, shortened for the action editor.
     */
    private async getSourceLabel(source: AudioSource): Promise<string> {
        if (source.type === AudioSourceType.Url) return AudioPlayerWidget.shortenLabel(source.url)
        if (!source.fileId) return 'unknown'

        try {
            const fileNode = await haptic.board.assets.getFileNode(source.fileId)
            return AudioPlayerWidget.shortenLabel(fileNode?.name)
        } catch (error) {
            AnalyticsHelper.error('Failed to read the name of the audio file', { fileId: source.fileId, error })
            return 'unknown'
        }
    }

    /**
     * Create a new {@link AudioPlayer} instance from a given audio source.
     *
     * @param source Audio source configuration (file asset or URL).
     * @returns Initialized {@link AudioPlayer} or `null` if initialization fails.
     */
    private async createNewPlayer(source: AudioSource): Promise<AudioPlayer | null> {
        let player: AudioPlayer
        try {
            if (source.type === AudioSourceType.FileAsset && source.fileId) {
                const url = await haptic.board.assets.getFileUrl(source.fileId)
                if (!url) {
                    AnalyticsHelper.error('Failed to get URL for file asset with ID', { fileId: source.fileId })
                    return null
                }
                player = new AudioPlayer(url, source.volume ?? 1, source.id, source.fileId)
            } else if (source.type === AudioSourceType.Url && source.url) {
                player = new AudioPlayer(source.url, source.volume ?? 1, source.id)
            } else {
                AnalyticsHelper.error('Invalid audio source configuration:', source)
                return null
            }
        } catch (error) {
            AnalyticsHelper.error('Error initializing audio player for source:', { source, error })
            return null
        }
        return player || null
    }

    /**
     * Start playing all configured sources one after another from the
     * beginning as a looping playlist.
     */
    private playAsPlaylist(): void {
        AnalyticsHelper.debug('playAsPlaylist')
        if (!this.players.length) return
        let currentIndex = 0
        let consecutiveFailures = 0
        const playNext = async () => {
            if (currentIndex >= this.players.length) currentIndex = 0
            const player = this.players[currentIndex]
            player.registerOnEndCallback(() => {
                this.onPlayerPlaybackEnded(player)

                currentIndex++
                void playNext()
            })

            await player.play(false)
            if (player.playing) {
                consecutiveFailures = 0
                this.triggerPlaybackStarted(player, true)
                return
            }

            consecutiveFailures++
            if (consecutiveFailures >= this.players.length) {
                AnalyticsHelper.error('Playlist stopped, none of the audio sources could be played')
                return
            }

            currentIndex++
            void playNext()
        }
        void playNext()
    }

    /**
     * Handle the "play file" action effect by playing the given file
     * and wiring appropriate start/end action triggers.
     *
     * Without a file or url the audio that was paused or stopped last is
     * resumed from the position it was left at.
     *
     * @param data Action effect payload, may contain a `fileId` or an `url`.
     */
    private async playFileFromActionEffect(data: Record<string, any>): Promise<void> {
        AnalyticsHelper.debug('playFileFromActionEffect', { data })
        const fileId: string | undefined = data?.fileId
        const volume: number | undefined = data?.volume
        const loop: boolean = !!data?.loop
        const url: string | undefined = data?.url
        const requestedPosition: number | null = AudioPlayer.getPosition(data?.position, data?.textPosition)

        const player = await this.resolvePlayerForPlayback(fileId, url, volume)
        if (!player) {
            AnalyticsHelper.error('No audio available to play for action effect data:', { data })
            return
        }

        const position = requestedPosition ?? this.rememberedPositionOf(player)

        if (data?.stopOthers) this.stopOtherPlayers(player)
        if (volume !== undefined) player.volume = volume
        if (position !== null) player.setPosition(position)

        if (!this.players.some((p) => p.id === player.id)) this.players.push(player)
        player.registerOnEndCallback(() => this.onPlayerPlaybackEnded(player))

        if (data?.paused) {
            this.pausePlayer(player)
            return
        }

        await player.play(loop)
        if (player.playing) this.triggerPlaybackStarted(player, loop)
    }

    /**
     * Handle the "play audio by ID" action effect.
     *
     * @param data Action effect payload, expected to contain a `sourceId`.
     */
    private async playSourceFromActionEffect(data: Record<string, any>): Promise<void> {
        AnalyticsHelper.debug('playSourceFromActionEffect', { data })
        const player = this.findPlayerOfSource(data?.sourceId)
        if (!player) return

        if (data?.stopOthers) this.stopOtherPlayers(player)
        if (data?.volume !== undefined) player.volume = data.volume

        const position = AudioPlayer.getPosition(data?.position, data?.textPosition)
        await this.play(player.id, !!data?.loop, position)
    }

    /**
     * Handle the "pause audio by ID" action effect, remembering the paused position.
     *
     * @param data Action effect payload, expected to contain a `sourceId`.
     */
    private pauseSourceFromActionEffect(data: Record<string, any>): void {
        AnalyticsHelper.debug('pauseSourceFromActionEffect', { data })
        const player = this.findPlayerOfSource(data?.sourceId)
        if (!player) return

        if (data?.stopOthers) this.stopOtherPlayers(player)

        if (data?.rewind) {
            this.stop(player.id)
            return
        }

        this.pausePlayer(player)
    }

    /**
     * Find the player of a configured audio source.
     *
     * @param sourceId Identifier of the configured source.
     * @returns The player of the source, or `undefined` when the source is unknown or failed to load.
     */
    private findPlayerOfSource(sourceId?: string): AudioPlayer | undefined {
        if (!sourceId) {
            AnalyticsHelper.error('No sourceId provided in action effect data', { sourceId })
            return undefined
        }

        const source = this.shared.sources.find((candidate) => candidate.id === sourceId)
        if (!source) {
            AnalyticsHelper.error('No audio source is configured with the given ID', { sourceId, sources: this.shared.sources })
            return undefined
        }

        const player = this.players.find((candidate) => candidate.id === sourceId)
        if (!player) AnalyticsHelper.error('The audio source could not be loaded, it has no player', { sourceId, source })

        return player
    }

    /**
     * Handle the "pause file" action effect.
     *
     * Without a file the currently playing audio is paused, falling back to the
     * audio that was played last. The paused file and position are remembered so
     * a parameterless play action continues where the playback stopped.
     *
     * @param data Action effect payload, may contain a `fileId` and a position.
     */
    private pauseFileFromActionEffect(data: Record<string, any>): void {
        AnalyticsHelper.debug('pauseFileFromActionEffect', { data })
        const fileId: string | undefined = data?.fileId
        const playersToPause = fileId
            ? this.players.filter((player) => player.fileId === fileId)
            : this.players.filter((player) => player.playing)

        if (!playersToPause.length && !fileId && this.lastPlaybackPlayer) playersToPause.push(this.lastPlaybackPlayer)

        if (!playersToPause.length) {
            AnalyticsHelper.error('No audio player found to pause', { data })
            return
        }

        const position = AudioPlayer.getPosition(data?.position, data?.textPosition)

        for (const player of playersToPause) {
            if (position !== null) player.setPosition(position)
            this.pausePlayer(player)
        }
    }

    /**
     * Find or create the player for a play action effect.
     *
     * When neither a file nor an url is given the last played audio is reused,
     * which makes the play action work without any parameters.
     *
     * @param fileId Optional file asset id to play.
     * @param url Optional audio url to play.
     * @param volume Volume used when a new player has to be created.
     * @returns The player to use, or `null` when none could be resolved.
     */
    private async resolvePlayerForPlayback(fileId?: string, url?: string, volume?: number): Promise<AudioPlayer | null> {
        const defaultVolume = volume ?? <number>WidgetSettings.settings.DefaultVolume ?? 1

        if (fileId) {
            return (
                this.players.find((player) => player.fileId === fileId) ??
                (await this.createNewPlayer({
                    type: AudioSourceType.FileAsset,
                    id: `file-${fileId}`,
                    fileId,
                    volume: defaultVolume,
                }))
            )
        }

        if (url) {
            return (
                this.players.find((player) => player.url === url) ??
                (await this.createNewPlayer({
                    type: AudioSourceType.Url,
                    id: `url-${simpleHash(url)}`,
                    url,
                    volume: defaultVolume,
                }))
            )
        }

        return this.lastPlaybackPlayer ?? null
    }

    /**
     * The position remembered for the given player when it was paused or stopped.
     *
     * @param player Player to look up.
     * @returns Remembered position in seconds, or `null` when the player is not the remembered one.
     */
    private rememberedPositionOf(player: AudioPlayer): number | null {
        const state = this.lastPlaybackState
        if (!state || state.playerId !== player.id) return null

        return state.position
    }

    /**
     * Forget the remembered position of a player that finished playing, so a
     * parameterless play action restarts the same file from the beginning.
     *
     * @param player Player that reached the end of its audio.
     */
    private resetRememberedPosition(player: AudioPlayer): void {
        if (this.lastPlaybackState?.playerId !== player.id) return

        this.lastPlaybackState = { ...this.lastPlaybackState, position: 0 }
    }
}

new AudioPlayerWidget()
