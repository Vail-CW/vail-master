/**
 * Scoring system for Vail Master
 *
 * Implements the Iambic Master scoring formula:
 * - Perfect trial: WPM × Target Length
 * - With errors: WPM × Target Length × 0.9 × (Target Length / Echo Length)
 */

/**
 * Calculate the score for a single trial
 *
 * @param {number} wpm - Words per minute
 * @param {number} targetLength - Length of target text (characters)
 * @param {number} echoLength - Length of echo text when matched (characters)
 * @returns {number} Score for the trial
 */
export function calculateTrialScore(wpm, targetLength, echoLength) {
    // Perfect trial
    if (echoLength === targetLength) {
        return wpm * targetLength
    }

    // With errors (echo longer than target means restarts/errors occurred)
    // Score penalty: 0.9 × (targetLength / echoLength)
    const penalty = 0.9 * (targetLength / echoLength)
    return wpm * targetLength * penalty
}

/**
 * Calculate maximum possible score for a trial
 *
 * @param {number} wpm - Words per minute
 * @param {number} targetLength - Length of target text
 * @returns {number} Maximum possible score
 */
export function calculateMaxScore(wpm, targetLength) {
    return wpm * targetLength
}

/**
 * Check if a trial was perfect (echo matches target exactly in length)
 *
 * @param {number} targetLength - Length of target text
 * @param {number} echoLength - Length of echo text
 * @returns {boolean} True if perfect
 */
export function isPerfectTrial(targetLength, echoLength) {
    return echoLength === targetLength
}

/**
 * Calculate efficiency percentage
 *
 * @param {number} actualScore - Actual score earned
 * @param {number} maxScore - Maximum possible score
 * @returns {number} Efficiency percentage (0-100)
 */
export function calculateEfficiency(actualScore, maxScore) {
    if (maxScore === 0) return 0
    return (actualScore / maxScore) * 100
}

/**
 * Scoring session tracker
 * Tracks scores across an entire run
 */
export class ScoringSession {
    constructor(wpm, runLength) {
        this.wpm = wpm
        this.runLength = runLength
        this.trials = []
        this.currentStreak = 0
        this.longestStreak = 0
        this.startTime = null
        this.endTime = null
    }

    /**
     * Start the scoring session
     */
    start() {
        this.startTime = Date.now()
        this.trials = []
        this.currentStreak = 0
        this.longestStreak = 0
    }

    /**
     * Record a completed trial
     *
     * @param {string} target - Target text
     * @param {string} echo - Echo text (full echo when match detected)
     * @param {number} trialTime - Time taken for the trial in ms
     */
    recordTrial(target, echo, trialTime) {
        const targetLength = target.replace(/\s/g, '').length  // Exclude spaces for scoring
        const echoLength = echo.replace(/\s/g, '').length

        const score = calculateTrialScore(this.wpm, targetLength, echoLength)
        const maxScore = calculateMaxScore(this.wpm, targetLength)
        const perfect = isPerfectTrial(targetLength, echoLength)

        // Update streak
        if (perfect) {
            this.currentStreak++
            if (this.currentStreak > this.longestStreak) {
                this.longestStreak = this.currentStreak
            }
        } else {
            this.currentStreak = 0
        }

        // Analyze character accuracy
        const charAnalysis = this.analyzeCharacters(target, echo)

        this.trials.push({
            target,
            echo,
            targetLength,
            echoLength,
            score,
            maxScore,
            perfect,
            trialTime,
            charAnalysis
        })
    }

    /**
     * Analyze which characters had errors
     *
     * @param {string} target - Target text
     * @param {string} echo - Echo text
     * @returns {Object} Character analysis { char: { attempts, errors } }
     */
    analyzeCharacters(target, echo) {
        const analysis = {}

        // Count characters in target
        for (const char of target.toUpperCase()) {
            if (char === ' ') continue
            if (!analysis[char]) {
                analysis[char] = { attempts: 0, errors: 0 }
            }
            analysis[char].attempts++
        }

        // For a simple analysis, if echo length > target length, distribute errors
        // proportionally across characters (this is a simplification)
        const targetNoSpace = target.replace(/\s/g, '').toUpperCase()
        const echoNoSpace = echo.replace(/\s/g, '').toUpperCase()

        if (echoNoSpace.length > targetNoSpace.length) {
            // Calculate error rate
            const errorRatio = 1 - (targetNoSpace.length / echoNoSpace.length)

            // Apply estimated errors to each character
            for (const char in analysis) {
                analysis[char].errors = Math.round(analysis[char].attempts * errorRatio)
            }
        }

        return analysis
    }

    /**
     * End the scoring session
     */
    end() {
        this.endTime = Date.now()
    }

    /**
     * Get current score total
     */
    getTotalScore() {
        return this.trials.reduce((sum, t) => sum + t.score, 0)
    }

    /**
     * Get maximum possible score
     */
    getMaxPossibleScore() {
        return this.trials.reduce((sum, t) => sum + t.maxScore, 0)
    }

    /**
     * Get perfect trial count
     */
    getPerfectCount() {
        return this.trials.filter(t => t.perfect).length
    }

    /**
     * Get current trial number (1-indexed)
     */
    getCurrentTrial() {
        return this.trials.length
    }

    /**
     * Get total time elapsed in ms
     */
    getTotalTime() {
        if (!this.startTime) return 0
        const end = this.endTime || Date.now()
        return end - this.startTime
    }

    /**
     * Get session summary
     */
    getSummary() {
        const totalScore = this.getTotalScore()
        const maxScore = this.getMaxPossibleScore()
        const perfectCount = this.getPerfectCount()
        const trialCount = this.trials.length
        const totalTime = this.getTotalTime()

        return {
            score: totalScore,
            maxScore: maxScore,
            efficiency: calculateEfficiency(totalScore, maxScore),
            perfectCount: perfectCount,
            perfectPercent: trialCount > 0 ? (perfectCount / trialCount) * 100 : 0,
            currentStreak: this.currentStreak,
            longestStreak: this.longestStreak,
            trialCount: trialCount,
            totalTrials: this.runLength,
            totalTime: totalTime,
            wpm: this.wpm,
            trials: this.trials
        }
    }

    /**
     * Get aggregated character accuracy from all trials
     */
    getCharacterAccuracy() {
        const combined = {}

        for (const trial of this.trials) {
            for (const [char, data] of Object.entries(trial.charAnalysis)) {
                if (!combined[char]) {
                    combined[char] = { attempts: 0, errors: 0 }
                }
                combined[char].attempts += data.attempts
                combined[char].errors += data.errors
            }
        }

        return combined
    }

    /**
     * Get score entry for storage
     */
    getScoreEntry(callsign) {
        const summary = this.getSummary()
        return {
            date: new Date().toISOString(),
            callsign: callsign || '',
            score: Math.round(summary.score * 10) / 10,  // Round to 1 decimal
            efficiency: Math.round(summary.efficiency * 10) / 10,
            perfectCount: summary.perfectCount,
            perfectPercent: Math.round(summary.perfectPercent * 10) / 10,
            longestStreak: summary.longestStreak,
            totalTime: summary.totalTime,
            wpm: summary.wpm
        }
    }
}

/**
 * Format a score for display
 *
 * @param {number} score - Score value
 * @returns {string} Formatted score
 */
export function formatScore(score) {
    if (score >= 1000) {
        return score.toLocaleString(undefined, { maximumFractionDigits: 0 })
    }
    return score.toFixed(1)
}

/**
 * Format time for display
 *
 * @param {number} ms - Time in milliseconds
 * @returns {string} Formatted time (e.g., "1:23" or "45.2s")
 */
export function formatTime(ms) {
    if (ms < 60000) {
        // Less than a minute, show seconds
        return (ms / 1000).toFixed(1) + 's'
    }
    // Show minutes:seconds
    const minutes = Math.floor(ms / 60000)
    const seconds = Math.floor((ms % 60000) / 1000)
    return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

/**
 * Format percentage for display
 *
 * @param {number} percent - Percentage value (0-100)
 * @returns {string} Formatted percentage
 */
export function formatPercent(percent) {
    return percent.toFixed(1) + '%'
}
