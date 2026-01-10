/**
 * Vail Master - Main Application
 *
 * CW Sending Trainer - inspired by Iambic Master
 * Uses Vail Repeater's keying and decoder technology
 */

import { Keyers, Numbers as KeyerNumbers } from './keyers.mjs'
import { Collection as InputCollection } from './inputs.mjs'
import { AudioOutput, DEFAULT_FREQ } from './outputs.mjs'
import { PracticeSession, PracticeState } from './practice.mjs'
import { formatScore, formatTime, formatPercent } from './scoring.mjs'
import * as Storage from './storage.mjs'
import { CHAR_SETS } from './exchange.mjs'

/**
 * Keyer wrapper that bridges between input system and VailMaster
 * This allows inputs to call Key() and Straight() on this wrapper,
 * which then routes through the actual keyer
 */
class KeyerWrapper {
    constructor(app) {
        this.app = app
        this.keyer = null
    }

    setKeyer(keyer) {
        this.keyer = keyer
    }

    Key(key, pressed) {
        if (this.keyer) {
            this.keyer.Key(key, pressed)
        }
    }

    Straight(pressed) {
        // Straight key bypasses the keyer logic and goes directly to TX
        if (pressed) {
            this.app.BeginTx()
        } else {
            this.app.EndTx()
        }
    }
}

/**
 * Main Vail Master Application
 */
class VailMaster {
    constructor() {
        // Audio context (created on first user interaction)
        this.audioContext = null
        this.audioOutput = null

        // Keyer wrapper for input system
        this.keyerWrapper = new KeyerWrapper(this)

        // Actual keyer
        this.keyer = null
        this.keyerMode = 'iambicb'

        // Input collection
        this.inputs = null

        // Practice session
        this.practice = null

        // UI update timer
        this.uiUpdateInterval = null

        // Bind methods
        this.BeginTx = this.BeginTx.bind(this)
        this.EndTx = this.EndTx.bind(this)

        // Initialize
        this.init()
    }

    /**
     * Initialize the application
     */
    init() {
        // Load settings
        this.loadSettings()

        // Set up UI event listeners
        this.setupUIListeners()

        // Initialize practice session
        this.initPractice()

        // Initialize score display
        this.updateScoreTable()

        // Show initial state
        this.updateUIState(PracticeState.IDLE)

        console.log('Vail Master initialized')

        // Show help modal for first-time users
        this.checkFirstTimeUser()
    }

    /**
     * Initialize audio (must be called from user interaction)
     */
    initAudio() {
        if (this.audioContext) return

        this.audioContext = new AudioContext()
        const settings = Storage.getAllSettings()

        this.audioOutput = new AudioOutput(this.audioContext, {
            frequency: settings.sidetoneFrequency,
            volume: settings.volume / 100,
            feedbackEnabled: settings.feedbackSounds
        })
    }

    /**
     * Initialize keyer with current mode
     */
    initKeyer() {
        // Clean up old keyer
        if (this.keyer) {
            this.keyer.Release()
        }

        // Create new keyer - 'this' is the transmitter (has BeginTx/EndTx)
        const KeyerClass = Keyers[this.keyerMode] || Keyers.iambicb
        this.keyer = new KeyerClass(this)

        // Connect keyer to wrapper so inputs can use it
        this.keyerWrapper.setKeyer(this.keyer)

        // Set dit duration from WPM
        const wpm = parseInt(document.getElementById('speed-slider').value) || 20
        const ditDuration = 1200 / wpm  // Standard PARIS timing
        this.keyer.SetDitDuration(ditDuration)

        // Initialize inputs if needed - they use the wrapper
        if (!this.inputs) {
            this.inputs = new InputCollection(this.keyerWrapper, (status) => {
                document.getElementById('midi-status').textContent = status
            })
        }

        // Update inputs with current settings
        this.inputs.SetDitDuration(ditDuration)
        this.inputs.SetKeyerMode(KeyerNumbers[this.keyerMode] || 8)
    }

    /**
     * Keyer calls this when transmission begins
     */
    BeginTx() {
        this.initAudio()
        this.audioOutput.Buzz()

        // Notify practice session
        if (this.practice) {
            this.practice.onKeyDown()
        }
    }

    /**
     * Keyer calls this when transmission ends
     */
    EndTx() {
        if (this.audioOutput) {
            this.audioOutput.Silence()
        }

        // Notify practice session
        if (this.practice) {
            this.practice.onKeyUp()
        }
    }

    /**
     * Handle straight key (for keyers that support it)
     */
    Straight(down) {
        if (down) {
            this.BeginTx()
        } else {
            this.EndTx()
        }
    }

    /**
     * Load settings from storage
     */
    loadSettings() {
        const settings = Storage.getAllSettings()

        // Apply to UI
        document.getElementById('callsign-input').value = settings.callsign
        document.getElementById('speed-slider').value = settings.wpm
        document.getElementById('speed-value').textContent = `${settings.wpm} WPM`
        document.getElementById('tone-slider').value = settings.sidetoneFrequency
        document.getElementById('tone-value').textContent = `${settings.sidetoneFrequency} Hz`
        document.getElementById('volume-slider').value = settings.volume
        document.getElementById('volume-value').textContent = `${settings.volume}%`
        document.getElementById('mode-select').value = settings.practiceMode
        document.getElementById('length-select').value = settings.runLength
        document.getElementById('keyer-select').value = settings.keyerMode
        document.getElementById('group-count').value = settings.groupCount
        document.getElementById('group-length').value = settings.groupLength
        document.getElementById('charset-select').value = settings.charset

        // Advanced decoder settings
        const bufferSize = settings.decoderBuffer || 20
        const flushTimeout = settings.decoderFlush || 600
        document.getElementById('buffer-slider').value = bufferSize
        document.getElementById('buffer-value').textContent = bufferSize
        document.getElementById('flush-slider').value = flushTimeout
        document.getElementById('flush-value').textContent = `${flushTimeout} ms`

        // Show/hide random options
        this.updateModeOptions(settings.practiceMode)

        this.keyerMode = settings.keyerMode
    }

    /**
     * Save a setting
     */
    saveSetting(key, value) {
        Storage.setSetting(key, value)
    }

    /**
     * Set up UI event listeners
     */
    setupUIListeners() {
        // Speed slider
        const speedSlider = document.getElementById('speed-slider')
        speedSlider.addEventListener('input', () => {
            const wpm = parseInt(speedSlider.value)
            document.getElementById('speed-value').textContent = `${wpm} WPM`
            this.saveSetting('wpm', wpm)

            // Update keyer timing
            if (this.keyer) {
                const ditDuration = 1200 / wpm
                this.keyer.SetDitDuration(ditDuration)
                if (this.inputs) {
                    this.inputs.SetDitDuration(ditDuration)
                }
            }

            // Update practice session
            if (this.practice) {
                this.practice.setWPM(wpm)
            }
        })

        // Tone slider
        const toneSlider = document.getElementById('tone-slider')
        toneSlider.addEventListener('input', () => {
            const freq = parseInt(toneSlider.value)
            document.getElementById('tone-value').textContent = `${freq} Hz`
            this.saveSetting('sidetoneFrequency', freq)

            if (this.audioOutput) {
                this.audioOutput.SetFrequency(freq)
            }
        })

        // Volume slider
        const volumeSlider = document.getElementById('volume-slider')
        volumeSlider.addEventListener('input', () => {
            const vol = parseInt(volumeSlider.value)
            document.getElementById('volume-value').textContent = `${vol}%`
            this.saveSetting('volume', vol)

            if (this.audioOutput) {
                this.audioOutput.SetVolume(vol / 100)
            }
        })

        // Advanced decoder settings - Buffer size
        const bufferSlider = document.getElementById('buffer-slider')
        bufferSlider.addEventListener('input', () => {
            const buffer = parseInt(bufferSlider.value)
            document.getElementById('buffer-value').textContent = buffer
            this.saveSetting('decoderBuffer', buffer)

            // Update practice session decoder if active
            if (this.practice && this.practice.decoder) {
                this.practice.decoder.setBufferSize(buffer)
            }
        })

        // Advanced decoder settings - Flush timeout
        const flushSlider = document.getElementById('flush-slider')
        flushSlider.addEventListener('input', () => {
            const flush = parseInt(flushSlider.value)
            document.getElementById('flush-value').textContent = `${flush} ms`
            this.saveSetting('decoderFlush', flush)

            // Update practice session decoder if active
            if (this.practice && this.practice.decoder) {
                this.practice.decoder.setFlushTimeout(flush)
            }
        })

        // Mode select
        const modeSelect = document.getElementById('mode-select')
        modeSelect.addEventListener('change', () => {
            const mode = modeSelect.value
            this.saveSetting('practiceMode', mode)
            this.updateModeOptions(mode)

            if (this.practice) {
                this.practice.setMode(mode)
            }
        })

        // Run length select
        const lengthSelect = document.getElementById('length-select')
        lengthSelect.addEventListener('change', () => {
            const length = parseInt(lengthSelect.value)
            this.saveSetting('runLength', length)

            if (this.practice) {
                this.practice.setRunLength(length)
            }
        })

        // Keyer select
        const keyerSelect = document.getElementById('keyer-select')
        keyerSelect.addEventListener('change', () => {
            this.keyerMode = keyerSelect.value
            this.saveSetting('keyerMode', this.keyerMode)
            this.initKeyer()
        })

        // Callsign input
        const callsignInput = document.getElementById('callsign-input')
        callsignInput.addEventListener('change', () => {
            const call = callsignInput.value.toUpperCase()
            callsignInput.value = call
            this.saveSetting('callsign', call)
        })

        // Group count/length/charset (for Mixed/Uniform modes)
        document.getElementById('group-count').addEventListener('change', (e) => {
            this.saveSetting('groupCount', parseInt(e.target.value))
            this.updateRandomParams()
        })
        document.getElementById('group-length').addEventListener('change', (e) => {
            this.saveSetting('groupLength', parseInt(e.target.value))
            this.updateRandomParams()
        })
        document.getElementById('charset-select').addEventListener('change', (e) => {
            this.saveSetting('charset', e.target.value)
            this.updateRandomParams()

            // Show custom charset editor if "custom" selected
            if (e.target.value === 'custom') {
                this.showCharsetEditor()
            }
        })

        // Start button
        document.getElementById('start-button').addEventListener('click', () => {
            this.startRun()
        })

        // Free Practice button
        document.getElementById('practice-button').addEventListener('click', () => {
            this.startFreePractice()
        })

        // Abort button
        document.getElementById('abort-button').addEventListener('click', () => {
            this.abort()
        })

        // Score tabs
        document.querySelectorAll('.score-tabs button').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.score-tabs button').forEach(b => b.classList.remove('is-active'))
                btn.classList.add('is-active')
                this.updateScoreTable()
            })
        })

        // Run length buttons in score panel
        document.querySelectorAll('.run-length-selector button').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.run-length-selector button').forEach(b => b.classList.remove('is-active'))
                btn.classList.add('is-active')
                this.updateScoreTable()
            })
        })

        // Charset modal
        document.getElementById('charset-cancel').addEventListener('click', () => {
            document.getElementById('charset-modal').style.display = 'none'
        })
        document.getElementById('charset-save').addEventListener('click', () => {
            this.saveCustomCharset()
        })

        // Help modal
        document.getElementById('help-button').addEventListener('click', () => {
            this.showHelpModal()
        })
        document.getElementById('help-close').addEventListener('click', () => {
            this.hideHelpModal()
        })
        document.getElementById('help-done').addEventListener('click', () => {
            this.hideHelpModal()
        })

        // Initialize keyer on first user interaction
        document.addEventListener('click', () => this.ensureInitialized(), { once: true })
        document.addEventListener('keydown', () => this.ensureInitialized(), { once: true })
    }

    /**
     * Ensure audio and keyer are initialized
     */
    ensureInitialized() {
        this.initAudio()
        this.initKeyer()
    }

    /**
     * Update mode-specific options visibility
     */
    updateModeOptions(mode) {
        const randomOptions = document.getElementById('random-options')
        if (mode === 'mixed' || mode === 'uniform') {
            randomOptions.style.display = 'grid'
        } else {
            randomOptions.style.display = 'none'
        }
    }

    /**
     * Update random parameters on practice session
     */
    updateRandomParams() {
        if (!this.practice) return

        const groupCount = parseInt(document.getElementById('group-count').value)
        const groupLength = parseInt(document.getElementById('group-length').value)
        const charset = document.getElementById('charset-select').value

        this.practice.setRandomParams(groupCount, groupLength, charset)
    }

    /**
     * Initialize practice session with callbacks
     */
    initPractice() {
        const settings = Storage.getAllSettings()

        this.practice = new PracticeSession({
            onStateChange: (state) => this.updateUIState(state),
            onTargetChange: (target) => this.updateTarget(target),
            onEchoChange: (echo) => this.updateEcho(echo),
            onScoreUpdate: (data) => this.updateScoreboard(data),
            onTrialComplete: (data) => this.onTrialComplete(data),
            onRunComplete: (summary) => this.onRunComplete(summary),
            onKeyEvent: (keying) => this.onKeyEvent(keying)
        })

        this.practice.setWPM(settings.wpm)
        this.practice.setRunLength(settings.runLength)
        this.practice.setMode(settings.practiceMode)
        this.practice.setRandomParams(settings.groupCount, settings.groupLength, settings.charset)
        this.practice.setDecoderBuffer(settings.decoderBuffer || 20)
        this.practice.setDecoderFlush(settings.decoderFlush || 600)
    }

    /**
     * Start a scored practice run
     */
    startRun() {
        this.ensureInitialized()

        // Handle clipboard mode
        const mode = document.getElementById('mode-select').value
        if (mode === 'clipboard') {
            navigator.clipboard.readText().then(text => {
                this.practice.setClipboardText(text)
                this.practice.startRun()
            }).catch(err => {
                console.warn('Clipboard read failed:', err)
                alert('Could not read clipboard. Please copy some text first.')
            })
        } else {
            this.practice.startRun()
        }

        // Start UI update timer
        this.startUIUpdateTimer()
    }

    /**
     * Start free practice mode
     */
    startFreePractice() {
        this.ensureInitialized()
        this.practice.startFreePractice()
    }

    /**
     * Abort current run
     */
    abort() {
        if (this.practice) {
            this.practice.abort()
        }
        this.stopUIUpdateTimer()
    }

    /**
     * Update UI state
     */
    updateUIState(state) {
        const startBtn = document.getElementById('start-button')
        const practiceBtn = document.getElementById('practice-button')
        const abortBtn = document.getElementById('abort-button')
        const indicator = document.getElementById('ready-indicator')
        const controls = document.querySelector('.controls-panel')

        // Reset classes
        indicator.className = 'ready-indicator'

        switch (state) {
            case PracticeState.IDLE:
                startBtn.style.display = ''
                practiceBtn.style.display = ''
                abortBtn.style.display = 'none'
                indicator.textContent = 'Press Start to begin'
                controls.querySelectorAll('select, input').forEach(el => el.disabled = false)
                this.stopUIUpdateTimer()
                break

            case PracticeState.READY:
                startBtn.style.display = 'none'
                practiceBtn.style.display = 'none'
                abortBtn.style.display = ''
                indicator.textContent = 'Ready - start keying!'
                indicator.classList.add('is-ready')
                controls.querySelectorAll('select, input:not(#volume-slider)').forEach(el => el.disabled = true)
                break

            case PracticeState.ACTIVE:
                indicator.textContent = ''
                indicator.classList.add('is-active')
                break

            case PracticeState.COMPLETE:
                indicator.textContent = 'Perfect!'
                indicator.classList.add('status-complete')
                break

            case PracticeState.FINISHED:
                startBtn.style.display = ''
                practiceBtn.style.display = ''
                abortBtn.style.display = 'none'
                indicator.textContent = 'Run complete!'
                controls.querySelectorAll('select, input').forEach(el => el.disabled = false)
                this.stopUIUpdateTimer()
                break

            case PracticeState.FREE_PRACTICE:
                startBtn.style.display = 'none'
                practiceBtn.style.display = 'none'
                abortBtn.style.display = ''
                indicator.textContent = 'Free Practice - key anything'
                indicator.classList.add('is-active')
                controls.querySelectorAll('select, input:not(#volume-slider)').forEach(el => el.disabled = true)
                break
        }
    }

    /**
     * Update target display
     */
    updateTarget(target) {
        const targetEl = document.getElementById('target-text')
        targetEl.textContent = target

        // Calculate width based on target length + 10 extra characters
        // Use a temporary span to measure actual text width
        const measureSpan = document.createElement('span')
        measureSpan.style.cssText = 'position: absolute; visibility: hidden; white-space: nowrap; font-family: Consolas, Monaco, Courier New, monospace; font-size: 1.5rem;'
        measureSpan.textContent = target + '0'.repeat(10) // Add 10 extra chars for measurement
        document.body.appendChild(measureSpan)
        const measuredWidth = measureSpan.offsetWidth
        document.body.removeChild(measureSpan)

        // Set width on both target and echo containers (with padding accounted for)
        const totalWidth = Math.max(300, measuredWidth + 32) // 32px for padding (0.75rem * 2 * 16px)
        targetEl.style.width = `${totalWidth}px`

        const echoContainer = document.querySelector('.echo-container')
        if (echoContainer) {
            echoContainer.style.width = `${totalWidth}px`
        }
    }

    /**
     * Update echo display (scrolling ticker)
     */
    updateEcho(echo) {
        const echoEl = document.getElementById('echo-text')
        const span = echoEl.querySelector('span') || echoEl

        // Update text
        span.textContent = echo

        // Scroll to show newest characters (they appear on the right, old ones scroll off left)
        // Use requestAnimationFrame to ensure layout completes before getting scrollWidth
        requestAnimationFrame(() => {
            echoEl.scrollLeft = echoEl.scrollWidth - echoEl.clientWidth
        })
    }

    /**
     * Update scoreboard display
     */
    updateScoreboard(data) {
        document.getElementById('score-value').textContent =
            `${formatScore(data.score)} (${formatPercent(data.efficiency)})`
        document.getElementById('perfect-value').textContent =
            `${data.perfectCount} (${formatPercent(data.perfectPercent)})`
        document.getElementById('streak-value').textContent =
            `${data.currentStreak} / ${data.longestStreak}`
        document.getElementById('trial-value').textContent =
            `${data.trialNumber || data.trialCount} of ${data.totalTrials}`
    }

    /**
     * Handle trial completion
     */
    onTrialComplete(data) {
        if (this.audioOutput && data.perfect) {
            this.audioOutput.PlaySuccess()
        }
    }

    /**
     * Handle run completion
     */
    onRunComplete(summary) {
        // Save score
        const mode = document.getElementById('mode-select').value
        const length = parseInt(document.getElementById('length-select').value)
        const callsign = document.getElementById('callsign-input').value

        if (this.practice.getScoringSession()) {
            const scoreEntry = this.practice.getScoringSession().getScoreEntry(callsign)
            Storage.saveScore(mode, length, scoreEntry)

            // Update character accuracy
            const charAccuracy = this.practice.getScoringSession().getCharacterAccuracy()
            Storage.batchUpdateCharAccuracy(charAccuracy)
        }

        // Update score table
        this.updateScoreTable()

        // Update problem characters
        this.updateProblemChars()

        // Play completion sound
        if (this.audioOutput) {
            this.audioOutput.PlaySuccess()
        }
    }

    /**
     * Handle key event (for visual feedback)
     */
    onKeyEvent(keying) {
        // Could add visual feedback here (e.g., flash the echo area)
    }

    /**
     * Start UI update timer for live time display
     */
    startUIUpdateTimer() {
        this.stopUIUpdateTimer()
        this.uiUpdateInterval = setInterval(() => {
            if (this.practice && this.practice.isRunning()) {
                const data = this.practice.getScoreData()
                document.getElementById('trial-time').textContent = formatTime(data.trialTime)
                document.getElementById('run-time').textContent = formatTime(data.totalTime)
            }
        }, 100)
    }

    /**
     * Stop UI update timer
     */
    stopUIUpdateTimer() {
        if (this.uiUpdateInterval) {
            clearInterval(this.uiUpdateInterval)
            this.uiUpdateInterval = null
        }
    }

    /**
     * Update score table display
     */
    updateScoreTable() {
        const modeBtn = document.querySelector('.score-tabs button.is-active')
        const lengthBtn = document.querySelector('.run-length-selector button.is-active')

        const mode = modeBtn ? modeBtn.dataset.mode : 'sprint'
        const length = lengthBtn ? parseInt(lengthBtn.dataset.length) : 10

        const scores = Storage.getScores(mode, length)
        const tbody = document.getElementById('score-table-body')

        if (scores.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: #999;">No scores yet</td></tr>'
            return
        }

        tbody.innerHTML = scores.slice(0, 20).map(score => {
            const date = new Date(score.date)
            const dateStr = `${date.getMonth() + 1}/${date.getDate()}`
            return `
                <tr>
                    <td>${dateStr}</td>
                    <td class="callsign">${score.callsign || '-'}</td>
                    <td>${formatScore(score.score)}</td>
                    <td>${score.efficiency.toFixed(0)}%</td>
                    <td>${score.perfectCount}/${length}</td>
                    <td>${score.longestStreak}</td>
                </tr>
            `
        }).join('')
    }

    /**
     * Update problem characters display
     */
    updateProblemChars() {
        const problems = Storage.getProblemCharacters(10)
        const container = document.getElementById('problem-chars')

        if (problems.length === 0) {
            container.innerHTML = '<span class="help">No problem characters detected yet</span>'
            return
        }

        container.innerHTML = problems.map(p => {
            const errorPct = (p.errorRate * 100).toFixed(0)
            return `<span class="problem-char" title="${p.errors}/${p.attempts} errors">${p.char} (${errorPct}%)</span>`
        }).join('')
    }

    /**
     * Show character set editor modal
     */
    showCharsetEditor() {
        const modal = document.getElementById('charset-modal')
        const editor = document.getElementById('charset-editor')
        const currentCustom = Storage.getSetting('customCharset') || CHAR_SETS.full

        // Build character grid
        const allChars = CHAR_SETS.full
        editor.innerHTML = allChars.split('').map(char => {
            const selected = currentCustom.includes(char) ? 'selected' : ''
            return `<div class="charset-char ${selected}" data-char="${char}">${char}</div>`
        }).join('')

        // Add click handlers
        editor.querySelectorAll('.charset-char').forEach(el => {
            el.addEventListener('click', () => {
                el.classList.toggle('selected')
            })
        })

        modal.style.display = 'flex'
    }

    /**
     * Save custom character set from editor
     */
    saveCustomCharset() {
        const editor = document.getElementById('charset-editor')
        const selected = Array.from(editor.querySelectorAll('.charset-char.selected'))
            .map(el => el.dataset.char)
            .join('')

        if (selected.length === 0) {
            alert('Please select at least one character')
            return
        }

        Storage.setSetting('customCharset', selected)
        CHAR_SETS.custom = selected

        if (this.practice) {
            this.practice.exchangeGenerator.setCustomCharset(selected)
        }

        document.getElementById('charset-modal').style.display = 'none'
    }

    /**
     * Check if this is first visit and show help modal
     */
    checkFirstTimeUser() {
        const hasSeenHelp = Storage.getSetting('hasSeenHowToUse', false)
        if (!hasSeenHelp) {
            // Small delay to let UI settle
            setTimeout(() => {
                this.showHelpModal()
            }, 500)
        }
    }

    /**
     * Show the help modal
     */
    showHelpModal() {
        const modal = document.getElementById('help-modal')
        modal.style.display = 'flex'

        // Mark as seen
        Storage.setSetting('hasSeenHowToUse', true)
    }

    /**
     * Hide the help modal
     */
    hideHelpModal() {
        const modal = document.getElementById('help-modal')
        modal.style.display = 'none'
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.vailMaster = new VailMaster()
})
