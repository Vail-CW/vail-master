/**
 * Practice Session Management for Vail Master
 *
 * Manages the state machine for practice sessions:
 * - idle: Waiting for Start
 * - ready: Showing "Ready", waiting for first key press
 * - active: Trial in progress, timer running
 * - complete: Trial matched, brief pause before next
 * - finished: Run complete, showing results
 * - freePractice: Free practice mode (no scoring)
 */

import { ScoringSession } from './scoring.mjs'
import { ExchangeGenerator } from './exchange.mjs'
import { VailDecoder } from './decoder.mjs'

/**
 * Practice states
 */
export const PracticeState = {
    IDLE: 'idle',
    READY: 'ready',
    ACTIVE: 'active',
    COMPLETE: 'complete',
    FINISHED: 'finished',
    FREE_PRACTICE: 'freePractice'
}

/**
 * Practice session manager
 */
export class PracticeSession {
    /**
     * @param {Object} callbacks - Callback functions for UI updates
     * @param {Function} callbacks.onStateChange - (state) => {}
     * @param {Function} callbacks.onTargetChange - (target) => {}
     * @param {Function} callbacks.onEchoChange - (echo) => {}
     * @param {Function} callbacks.onScoreUpdate - (scoreData) => {}
     * @param {Function} callbacks.onTrialComplete - (trialData) => {}
     * @param {Function} callbacks.onRunComplete - (summary) => {}
     * @param {Function} callbacks.onKeyEvent - (keying) => {} - for visual feedback
     */
    constructor(callbacks = {}) {
        this.callbacks = callbacks

        // State
        this.state = PracticeState.IDLE
        this.currentTarget = ''
        this.currentEcho = ''
        this.trialStartTime = null
        this.trialNumber = 0

        // Configuration
        this.wpm = 20
        this.runLength = 10
        this.autoAdvanceDelay = 1000  // ms

        // Components
        this.exchangeGenerator = new ExchangeGenerator()
        this.scoring = null
        this.decoder = null

        // Timing tracking for decoder
        this.keyDownTime = null
        this.isKeying = false

        // Match detection
        this.checkMatchTimeout = null
    }

    /**
     * Set WPM
     */
    setWPM(wpm) {
        this.wpm = wpm
        if (this.decoder) {
            this.decoder.setWPM(wpm)
        }
    }

    /**
     * Set run length
     */
    setRunLength(length) {
        this.runLength = length
    }

    /**
     * Set auto-advance delay
     */
    setAutoAdvanceDelay(delay) {
        this.autoAdvanceDelay = delay
    }

    /**
     * Set practice mode
     */
    setMode(mode) {
        this.exchangeGenerator.setMode(mode)
    }

    /**
     * Set random parameters (for Mixed/Uniform modes)
     */
    setRandomParams(groupCount, groupLength, charset) {
        this.exchangeGenerator.setRandomParams(groupCount, groupLength, charset)
    }

    /**
     * Set clipboard text
     */
    setClipboardText(text) {
        this.exchangeGenerator.setClipboardText(text, this.runLength)
    }

    /**
     * Set decoder buffer size
     */
    setDecoderBuffer(bufferSize) {
        this.decoderBuffer = bufferSize
        if (this.decoder) {
            this.decoder.setBufferSize(bufferSize)
        }
    }

    /**
     * Set decoder flush timeout
     */
    setDecoderFlush(flushTimeout) {
        this.decoderFlush = flushTimeout
        if (this.decoder) {
            this.decoder.setFlushTimeout(flushTimeout)
        }
    }

    /**
     * Initialize the decoder
     */
    initDecoder() {
        this.decoder = new VailDecoder(
            (text) => this.onDecodedText(text),
            this.wpm,
            this.decoderBuffer || 20,
            this.decoderFlush || 600
        )
    }

    /**
     * Update state and notify callback
     */
    setState(newState) {
        this.state = newState
        if (this.callbacks.onStateChange) {
            this.callbacks.onStateChange(newState)
        }
    }

    /**
     * Start a scored practice run
     */
    startRun() {
        if (this.state !== PracticeState.IDLE && this.state !== PracticeState.FINISHED) {
            return
        }

        // Initialize components
        this.scoring = new ScoringSession(this.wpm, this.runLength)
        this.exchangeGenerator.resetSerialNumber()
        this.initDecoder()

        // Start scoring
        this.scoring.start()

        // Reset state
        this.trialNumber = 0
        this.currentEcho = ''

        // Start first trial
        this.startNextTrial()
    }

    /**
     * Start free practice mode
     */
    startFreePractice() {
        if (this.state !== PracticeState.IDLE && this.state !== PracticeState.FINISHED) {
            return
        }

        this.initDecoder()
        this.scoring = null
        this.currentTarget = ''
        this.currentEcho = ''

        this.setState(PracticeState.FREE_PRACTICE)

        if (this.callbacks.onTargetChange) {
            this.callbacks.onTargetChange('Free Practice Mode')
        }
        if (this.callbacks.onEchoChange) {
            this.callbacks.onEchoChange('')
        }
    }

    /**
     * Start the next trial
     */
    startNextTrial() {
        this.trialNumber++

        // Generate new target
        this.currentTarget = this.exchangeGenerator.generate(this.trialNumber - 1)
        this.currentEcho = ''

        // Reset decoder
        this.decoder.clear()

        // Update UI
        if (this.callbacks.onTargetChange) {
            this.callbacks.onTargetChange(this.currentTarget)
        }
        if (this.callbacks.onEchoChange) {
            this.callbacks.onEchoChange('')
        }

        // Go to ready state
        this.setState(PracticeState.READY)
        this.trialStartTime = null
    }

    /**
     * Handle decoded text from the decoder
     */
    onDecodedText(text) {
        if (this.state !== PracticeState.READY &&
            this.state !== PracticeState.ACTIVE &&
            this.state !== PracticeState.FREE_PRACTICE) {
            return
        }

        // Append to echo
        this.currentEcho += text

        // Update UI
        if (this.callbacks.onEchoChange) {
            this.callbacks.onEchoChange(this.currentEcho)
        }

        // Check for match (debounced)
        if (this.state === PracticeState.ACTIVE) {
            this.scheduleMatchCheck()
        }
    }

    /**
     * Schedule a match check (debounced to avoid checking on every character)
     */
    scheduleMatchCheck() {
        if (this.checkMatchTimeout) {
            clearTimeout(this.checkMatchTimeout)
        }
        this.checkMatchTimeout = setTimeout(() => {
            this.checkForMatch()
        }, 100)
    }

    /**
     * Check if the echo matches the target
     */
    checkForMatch() {
        if (this.state !== PracticeState.ACTIVE) {
            return
        }

        // Normalize both strings for comparison
        const normalizedTarget = this.normalizeForComparison(this.currentTarget)
        const normalizedEcho = this.normalizeForComparison(this.currentEcho)

        // Check if echo ENDS with the target
        if (normalizedEcho.endsWith(normalizedTarget)) {
            this.completeTrial()
        }
    }

    /**
     * Normalize text for comparison
     * - Uppercase
     * - Remove extra spaces
     * - Handle * as wildcard (unrecognized morse)
     */
    normalizeForComparison(text) {
        return text.toUpperCase().replace(/\s+/g, ' ').trim()
    }

    /**
     * Complete the current trial
     */
    completeTrial() {
        const trialTime = Date.now() - this.trialStartTime

        // Record score
        if (this.scoring) {
            this.scoring.recordTrial(this.currentTarget, this.currentEcho, trialTime)
        }

        // Update UI with score
        if (this.callbacks.onScoreUpdate && this.scoring) {
            this.callbacks.onScoreUpdate(this.scoring.getSummary())
        }

        // Notify trial complete
        if (this.callbacks.onTrialComplete) {
            this.callbacks.onTrialComplete({
                target: this.currentTarget,
                echo: this.currentEcho,
                trialTime,
                trialNumber: this.trialNumber,
                perfect: this.currentEcho.length === this.currentTarget.length
            })
        }

        // Check if run is complete
        if (this.trialNumber >= this.runLength) {
            this.completeRun()
        } else {
            // Set to complete state briefly, then advance
            this.setState(PracticeState.COMPLETE)

            setTimeout(() => {
                if (this.state === PracticeState.COMPLETE) {
                    this.startNextTrial()
                }
            }, this.autoAdvanceDelay)
        }
    }

    /**
     * Complete the entire run
     */
    completeRun() {
        if (this.scoring) {
            this.scoring.end()
        }

        this.setState(PracticeState.FINISHED)

        if (this.callbacks.onRunComplete && this.scoring) {
            this.callbacks.onRunComplete(this.scoring.getSummary())
        }
    }

    /**
     * Abort the current run
     */
    abort() {
        if (this.checkMatchTimeout) {
            clearTimeout(this.checkMatchTimeout)
        }

        if (this.scoring) {
            this.scoring.end()
        }

        this.setState(PracticeState.IDLE)
        this.currentTarget = ''
        this.currentEcho = ''
    }

    /**
     * Handle key down event (for timing to decoder)
     * Called when user starts keying
     */
    onKeyDown() {
        if (this.isKeying) return

        this.isKeying = true
        this.keyDownTime = Date.now()

        // If in ready state, start the trial timer
        if (this.state === PracticeState.READY) {
            this.trialStartTime = Date.now()
            this.setState(PracticeState.ACTIVE)
        }

        if (this.callbacks.onKeyEvent) {
            this.callbacks.onKeyEvent(true)
        }
    }

    /**
     * Handle key up event (for timing to decoder)
     * Called when user stops keying
     */
    onKeyUp() {
        if (!this.isKeying) return

        this.isKeying = false

        const duration = Date.now() - this.keyDownTime

        // Send timing to decoder
        if (this.decoder && duration > 0) {
            this.decoder.addTone(duration, this.keyDownTime)
        }

        if (this.callbacks.onKeyEvent) {
            this.callbacks.onKeyEvent(false)
        }
    }

    /**
     * Get current score data (for UI updates during practice)
     */
    getScoreData() {
        if (!this.scoring) {
            return {
                score: 0,
                efficiency: 0,
                perfectCount: 0,
                perfectPercent: 0,
                currentStreak: 0,
                longestStreak: 0,
                trialNumber: this.trialNumber,
                totalTrials: this.runLength,
                trialTime: this.trialStartTime ? Date.now() - this.trialStartTime : 0,
                totalTime: 0
            }
        }

        const summary = this.scoring.getSummary()
        return {
            ...summary,
            trialNumber: this.trialNumber,
            trialTime: this.trialStartTime ? Date.now() - this.trialStartTime : 0
        }
    }

    /**
     * Get the scoring session (for saving results)
     */
    getScoringSession() {
        return this.scoring
    }

    /**
     * Check if a run is in progress
     */
    isRunning() {
        return this.state === PracticeState.READY ||
               this.state === PracticeState.ACTIVE ||
               this.state === PracticeState.COMPLETE
    }

    /**
     * Check if in free practice mode
     */
    isFreePractice() {
        return this.state === PracticeState.FREE_PRACTICE
    }
}
