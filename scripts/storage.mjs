/**
 * Storage management for Vail Master
 * Handles localStorage for settings and score history
 */

const STORAGE_PREFIX = 'vailmaster_'

// Default settings
const DEFAULT_SETTINGS = {
    callsign: '',
    wpm: 20,
    keyerMode: 'iambicb',
    sidetoneFrequency: 550,
    volume: 50,
    practiceMode: 'sprint',
    runLength: 10,
    groupCount: 2,
    groupLength: 5,
    charset: 'full',
    customCharset: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
    feedbackSounds: true,
    autoAdvanceDelay: 1000,  // ms
    decoderBuffer: 20,       // Adaptive buffer size (lower = faster, less adaptive)
    decoderFlush: 600,       // Flush timeout in ms (lower = quicker character finalization)
    hasSeenHowToUse: false   // First-time visitor detection
}

/**
 * Get a setting from localStorage
 * @param {string} key - Setting key
 * @param {*} defaultValue - Default value if not found
 * @returns {*} The setting value
 */
export function getSetting(key, defaultValue = null) {
    try {
        const stored = localStorage.getItem(STORAGE_PREFIX + key)
        if (stored === null) {
            return defaultValue !== null ? defaultValue : DEFAULT_SETTINGS[key]
        }
        return JSON.parse(stored)
    } catch (e) {
        console.warn(`Error reading setting ${key}:`, e)
        return defaultValue !== null ? defaultValue : DEFAULT_SETTINGS[key]
    }
}

/**
 * Save a setting to localStorage
 * @param {string} key - Setting key
 * @param {*} value - Value to save
 */
export function setSetting(key, value) {
    try {
        localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value))
    } catch (e) {
        console.warn(`Error saving setting ${key}:`, e)
    }
}

/**
 * Get all settings
 * @returns {Object} All settings with defaults
 */
export function getAllSettings() {
    const settings = {}
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
        settings[key] = getSetting(key)
    }
    return settings
}

/**
 * Save multiple settings at once
 * @param {Object} settings - Settings object
 */
export function saveAllSettings(settings) {
    for (const [key, value] of Object.entries(settings)) {
        setSetting(key, value)
    }
}

/**
 * Reset all settings to defaults
 */
export function resetSettings() {
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
        localStorage.removeItem(STORAGE_PREFIX + key)
    }
}

// Score storage keys are formatted as: scores_{mode}_{length}
// e.g., scores_sprint_10, scores_sweepstakes_25

/**
 * Get the storage key for a score table
 * @param {string} mode - Practice mode
 * @param {number} length - Run length
 * @returns {string} Storage key
 */
function getScoreKey(mode, length) {
    return `${STORAGE_PREFIX}scores_${mode}_${length}`
}

/**
 * Score entry structure:
 * {
 *   date: ISO date string,
 *   callsign: string,
 *   score: number,
 *   efficiency: number (0-100),
 *   perfectCount: number,
 *   perfectPercent: number (0-100),
 *   longestStreak: number,
 *   totalTime: number (ms),
 *   wpm: number
 * }
 */

/**
 * Get scores for a specific mode and run length
 * @param {string} mode - Practice mode
 * @param {number} length - Run length
 * @returns {Array} Array of score entries
 */
export function getScores(mode, length) {
    try {
        const stored = localStorage.getItem(getScoreKey(mode, length))
        if (stored === null) {
            return []
        }
        return JSON.parse(stored)
    } catch (e) {
        console.warn(`Error reading scores for ${mode}/${length}:`, e)
        return []
    }
}

/**
 * Save a new score entry
 * @param {string} mode - Practice mode
 * @param {number} length - Run length
 * @param {Object} scoreEntry - Score entry object
 */
export function saveScore(mode, length, scoreEntry) {
    try {
        const scores = getScores(mode, length)

        // Add timestamp if not present
        if (!scoreEntry.date) {
            scoreEntry.date = new Date().toISOString()
        }

        // Add to beginning (most recent first)
        scores.unshift(scoreEntry)

        // Keep only last 100 entries per mode/length
        const trimmed = scores.slice(0, 100)

        localStorage.setItem(getScoreKey(mode, length), JSON.stringify(trimmed))
    } catch (e) {
        console.warn(`Error saving score for ${mode}/${length}:`, e)
    }
}

/**
 * Clear scores for a specific mode and run length
 * @param {string} mode - Practice mode
 * @param {number} length - Run length
 */
export function clearScores(mode, length) {
    localStorage.removeItem(getScoreKey(mode, length))
}

/**
 * Clear all scores
 */
export function clearAllScores() {
    const modes = ['sprint', 'sweepstakes', 'mixed', 'uniform', 'clipboard']
    const lengths = [10, 25, 50]

    for (const mode of modes) {
        for (const length of lengths) {
            clearScores(mode, length)
        }
    }
}

// Character accuracy tracking
const CHAR_ACCURACY_KEY = STORAGE_PREFIX + 'char_accuracy'

/**
 * Character accuracy structure:
 * {
 *   'A': { attempts: number, errors: number },
 *   'B': { attempts: number, errors: number },
 *   ...
 * }
 */

/**
 * Get character accuracy data
 * @returns {Object} Character accuracy data
 */
export function getCharAccuracy() {
    try {
        const stored = localStorage.getItem(CHAR_ACCURACY_KEY)
        if (stored === null) {
            return {}
        }
        return JSON.parse(stored)
    } catch (e) {
        console.warn('Error reading character accuracy:', e)
        return {}
    }
}

/**
 * Update character accuracy data
 * @param {string} char - Character
 * @param {boolean} correct - Whether it was sent correctly
 */
export function updateCharAccuracy(char, correct) {
    try {
        const accuracy = getCharAccuracy()

        if (!accuracy[char]) {
            accuracy[char] = { attempts: 0, errors: 0 }
        }

        accuracy[char].attempts++
        if (!correct) {
            accuracy[char].errors++
        }

        localStorage.setItem(CHAR_ACCURACY_KEY, JSON.stringify(accuracy))
    } catch (e) {
        console.warn('Error updating character accuracy:', e)
    }
}

/**
 * Batch update character accuracy (more efficient for bulk updates)
 * @param {Object} updates - { char: { attempts: n, errors: n }, ... }
 */
export function batchUpdateCharAccuracy(updates) {
    try {
        const accuracy = getCharAccuracy()

        for (const [char, data] of Object.entries(updates)) {
            if (!accuracy[char]) {
                accuracy[char] = { attempts: 0, errors: 0 }
            }
            accuracy[char].attempts += data.attempts || 0
            accuracy[char].errors += data.errors || 0
        }

        localStorage.setItem(CHAR_ACCURACY_KEY, JSON.stringify(accuracy))
    } catch (e) {
        console.warn('Error batch updating character accuracy:', e)
    }
}

/**
 * Get problem characters (highest error rate)
 * @param {number} limit - Maximum number of characters to return
 * @returns {Array} Array of {char, errorRate, attempts, errors}
 */
export function getProblemCharacters(limit = 10) {
    const accuracy = getCharAccuracy()
    const chars = []

    for (const [char, data] of Object.entries(accuracy)) {
        if (data.attempts >= 5) {  // Only include if attempted at least 5 times
            const errorRate = data.errors / data.attempts
            chars.push({
                char,
                errorRate,
                attempts: data.attempts,
                errors: data.errors
            })
        }
    }

    // Sort by error rate descending
    chars.sort((a, b) => b.errorRate - a.errorRate)

    // Return only characters with errors
    return chars.filter(c => c.errors > 0).slice(0, limit)
}

/**
 * Clear character accuracy data
 */
export function clearCharAccuracy() {
    localStorage.removeItem(CHAR_ACCURACY_KEY)
}

/**
 * Export all data as JSON
 * @returns {Object} All stored data
 */
export function exportAllData() {
    const data = {
        settings: getAllSettings(),
        scores: {},
        charAccuracy: getCharAccuracy(),
        exportDate: new Date().toISOString()
    }

    const modes = ['sprint', 'sweepstakes', 'mixed', 'uniform', 'clipboard']
    const lengths = [10, 25, 50]

    for (const mode of modes) {
        for (const length of lengths) {
            const scores = getScores(mode, length)
            if (scores.length > 0) {
                data.scores[`${mode}_${length}`] = scores
            }
        }
    }

    return data
}

/**
 * Import data from JSON
 * @param {Object} data - Data object from exportAllData
 */
export function importAllData(data) {
    if (data.settings) {
        saveAllSettings(data.settings)
    }

    if (data.scores) {
        for (const [key, scores] of Object.entries(data.scores)) {
            const [mode, length] = key.split('_')
            localStorage.setItem(getScoreKey(mode, parseInt(length)), JSON.stringify(scores))
        }
    }

    if (data.charAccuracy) {
        localStorage.setItem(CHAR_ACCURACY_KEY, JSON.stringify(data.charAccuracy))
    }
}

export { DEFAULT_SETTINGS }
