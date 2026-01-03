/**
 * Target Text Generation for Vail Master
 *
 * Generates target text for each practice mode:
 * - Sprint: CALL # CALL NAME STATE
 * - Sweepstakes: NR PREC CALL CK SEC
 * - Mixed: Random groups of mixed characters
 * - Uniform: Random groups of single character
 * - Clipboard: User-provided text
 */

// US States (2-letter abbreviations)
const US_STATES = [
    'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
    'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
    'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
    'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
    'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
    'DC'
]

// ARRL Sections for Sweepstakes
const ARRL_SECTIONS = [
    // New England
    'CT', 'EMA', 'ME', 'NH', 'RI', 'VT', 'WMA',
    // Atlantic
    'ENY', 'NLI', 'NNJ', 'SNJ', 'WNY',
    // Central
    'IL', 'IN', 'WI',
    // Dakota
    'MN', 'ND', 'SD',
    // Delta
    'AR', 'LA', 'MS', 'TN',
    // Great Lakes
    'MI', 'OH',
    // Hudson
    'ENY', 'NLI', 'NNJ', 'SNJ',
    // Midwest
    'IA', 'KS', 'MO', 'NE',
    // New England
    'CT', 'EMA', 'ME', 'NH', 'RI', 'VT', 'WMA',
    // Northwestern
    'AK', 'EWA', 'ID', 'MT', 'OR', 'WWA', 'WY',
    // Pacific
    'EB', 'LAX', 'ORG', 'PAC', 'SB', 'SCV', 'SDG', 'SF', 'SJV', 'SV',
    // Roanoke
    'MDC', 'NC', 'SC', 'VA', 'WV',
    // Rocky Mountain
    'CO', 'NM', 'UT', 'WY',
    // Southeastern
    'AL', 'GA', 'KY', 'NFL', 'PR', 'SFL', 'TN', 'VI', 'WCF',
    // Southwestern
    'AZ', 'LAX', 'ORG', 'PAC', 'SB', 'SCV', 'SDG', 'SV',
    // West Gulf
    'NTX', 'OK', 'STX', 'WTX',
    // Canada
    'AB', 'BC', 'GTA', 'MAR', 'MB', 'NL', 'NT', 'ONE', 'ONN', 'ONS', 'PE', 'QC', 'SK', 'TER'
]

// Sweepstakes precedences
const SS_PRECEDENCES = ['A', 'B', 'Q', 'M', 'S', 'U']

// Common first names for Sprint exchanges
const FIRST_NAMES = [
    'JOHN', 'MARY', 'BOB', 'ALICE', 'TOM', 'JANE', 'MIKE', 'SUE',
    'DAVE', 'LINDA', 'BILL', 'PAT', 'JIM', 'KAY', 'DAN', 'ANN',
    'RON', 'BETH', 'STEVE', 'CAROL', 'MARK', 'JEAN', 'PAUL', 'JUDY',
    'RICK', 'DONNA', 'JEFF', 'DIANE', 'SCOTT', 'NANCY', 'CHRIS', 'HELEN',
    'GARY', 'RUTH', 'BRIAN', 'JOAN', 'KEVIN', 'ROSE', 'JASON', 'MARIE',
    'TIM', 'GRACE', 'ERIC', 'SARA', 'MATT', 'LISA', 'ANDY', 'KATE',
    'JOE', 'AMY', 'RAY', 'LAURA', 'ED', 'SUSAN', 'JACK', 'KAREN',
    'PETE', 'KATHY', 'FRANK', 'LYNN', 'CARL', 'GAIL', 'TONY', 'DAWN',
    'GREG', 'ROBIN', 'BRAD', 'SHERRY', 'DOUG', 'TAMMY', 'ALAN', 'WENDY',
    'WAYNE', 'CHRIS', 'DEAN', 'VICKI', 'GLEN', 'CINDY', 'BRUCE', 'SANDY',
    'ROGER', 'DEBBIE', 'KEITH', 'BONNIE', 'TERRY', 'CONNIE', 'RANDY', 'TERRI',
    'BARRY', 'PENNY', 'LARRY', 'BECKY', 'JERRY', 'CHERYL', 'DENNIS', 'BRENDA',
    'ROB', 'KIM', 'SAM', 'JAN', 'LEE', 'JO', 'KEN', 'MEG'
]

// Sample callsigns (mix of US and DX)
const CALLSIGNS = [
    // US
    'W1AW', 'K1ABC', 'N1XYZ', 'W2ABC', 'K2XYZ', 'N2DEF', 'W3ABC', 'K3LR',
    'N3XYZ', 'W4ABC', 'K4XYZ', 'N4DEF', 'W5ABC', 'K5XYZ', 'N5DEF', 'W6ABC',
    'K6XYZ', 'N6DEF', 'W7ABC', 'K7XYZ', 'N7DEF', 'W8ABC', 'K8XYZ', 'N8DEF',
    'W9ABC', 'K9XYZ', 'N9DEF', 'W0ABC', 'K0XYZ', 'N0DEF',
    'WA1ABC', 'WB2XYZ', 'KC3DEF', 'KD4GHI', 'KE5JKL', 'KF6MNO',
    'KG7PQR', 'KI8STU', 'KJ9VWX', 'KK0YZA',
    'AA1BC', 'AB2CD', 'AC3DE', 'AD4EF', 'AE5FG', 'AF6GH',
    'AG7HI', 'AI8IJ', 'AJ9JK', 'AK0KL',
    // DX
    'VE1ABC', 'VE2XYZ', 'VE3DEF', 'VE7GHI', 'VA3JKL',
    'G3ABC', 'G4XYZ', 'M0DEF', 'GW3GHI',
    'DL1ABC', 'DK2XYZ', 'DJ3DEF',
    'JA1ABC', 'JH2XYZ', 'JR3DEF',
    'VK1ABC', 'VK2XYZ', 'VK3DEF',
    'ZL1ABC', 'ZL2XYZ',
    'F5ABC', 'F6XYZ',
    'I1ABC', 'IK2XYZ',
    'EA1ABC', 'EA4XYZ',
    'ON4ABC', 'PA3XYZ',
    'SM5ABC', 'LA3XYZ',
    'OH2ABC', 'UA3XYZ',
    'LU1ABC', 'PY2XYZ', 'CE3DEF',
    'ZS6ABC', 'A71A', '9A1A'
]

// Character sets
const CHAR_SETS = {
    letters: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    numbers: '0123456789',
    punctuation: '.,?/=+-',
    prosigns: '<AR><SK><BT><KN>',  // Will need special handling
    full: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,?/=+-'
}

/**
 * Get a random element from an array
 */
function randomChoice(arr) {
    return arr[Math.floor(Math.random() * arr.length)]
}

/**
 * Get a random integer between min and max (inclusive)
 */
function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min
}

/**
 * Generate a random callsign
 */
function generateCallsign() {
    return randomChoice(CALLSIGNS)
}

/**
 * Generate a random first name
 */
function generateName() {
    return randomChoice(FIRST_NAMES)
}

/**
 * Generate a random US state
 */
function generateState() {
    return randomChoice(US_STATES)
}

/**
 * Generate a random ARRL section
 */
function generateSection() {
    return randomChoice(ARRL_SECTIONS)
}

/**
 * Generate Sprint exchange
 * Format: CALL # CALL NAME STATE
 * Example: W1AW 123 A K3NK 76 EPA
 */
export function generateSprintExchange(serialNumber) {
    const theirCall = generateCallsign()
    const myCall = generateCallsign()
    const name = generateName()
    const state = generateState()

    return `${theirCall} ${serialNumber} A ${myCall} ${name} ${state}`
}

/**
 * Generate Sweepstakes exchange
 * Format: NR PREC CALL CK SEC
 * Example: 123 A W1AW 72 CT
 */
export function generateSweepstakesExchange(serialNumber) {
    const prec = randomChoice(SS_PRECEDENCES)
    const call = generateCallsign()
    const check = String(randomInt(50, 99))  // 2-digit year licensed
    const section = generateSection()

    return `${serialNumber} ${prec} ${call} ${check} ${section}`
}

/**
 * Generate Mixed mode target
 * Random groups of mixed characters
 */
export function generateMixedTarget(groupCount, groupLength, charset = 'full') {
    const chars = CHAR_SETS[charset] || CHAR_SETS.full
    const groups = []

    for (let g = 0; g < groupCount; g++) {
        let group = ''
        for (let c = 0; c < groupLength; c++) {
            group += chars[randomInt(0, chars.length - 1)]
        }
        groups.push(group)
    }

    return groups.join(' ')
}

/**
 * Generate Uniform mode target
 * Random groups of single character repeated
 */
export function generateUniformTarget(groupCount, groupLength, charset = 'full') {
    const chars = CHAR_SETS[charset] || CHAR_SETS.full
    const groups = []

    for (let g = 0; g < groupCount; g++) {
        const char = chars[randomInt(0, chars.length - 1)]
        groups.push(char.repeat(groupLength))
    }

    return groups.join(' ')
}

/**
 * Clean clipboard text for morse practice
 * Remove invalid characters, uppercase, normalize spaces
 */
export function cleanClipboardText(text) {
    if (!text) return ''

    // Uppercase
    text = text.toUpperCase()

    // Replace common punctuation with morse-valid equivalents
    text = text.replace(/['']/g, "'")
    text = text.replace(/[""]/g, '"')
    text = text.replace(/—/g, '-')
    text = text.replace(/…/g, '...')

    // Keep only valid morse characters
    const validChars = CHAR_SETS.full + ' '
    let cleaned = ''
    for (const char of text) {
        if (validChars.includes(char)) {
            cleaned += char
        }
    }

    // Normalize whitespace
    cleaned = cleaned.replace(/\s+/g, ' ').trim()

    return cleaned
}

/**
 * Split text into chunks for multiple trials
 */
export function splitTextForTrials(text, numTrials) {
    const words = text.split(' ')
    const wordsPerTrial = Math.ceil(words.length / numTrials)
    const trials = []

    for (let i = 0; i < numTrials; i++) {
        const start = i * wordsPerTrial
        const end = Math.min(start + wordsPerTrial, words.length)
        const chunk = words.slice(start, end).join(' ')
        if (chunk) {
            trials.push(chunk)
        }
    }

    // If we don't have enough chunks, repeat from the beginning
    while (trials.length < numTrials) {
        trials.push(trials[trials.length % trials.length] || text.split(' ').slice(0, wordsPerTrial).join(' '))
    }

    return trials
}

/**
 * Exchange generator class for managing practice sessions
 */
export class ExchangeGenerator {
    constructor() {
        this.mode = 'sprint'
        this.serialNumber = 1
        this.groupCount = 2
        this.groupLength = 5
        this.charset = 'full'
        this.customCharset = CHAR_SETS.full
        this.clipboardText = ''
        this.clipboardTrials = []
    }

    /**
     * Set the practice mode
     */
    setMode(mode) {
        this.mode = mode
    }

    /**
     * Set parameters for Mixed/Uniform modes
     */
    setRandomParams(groupCount, groupLength, charset) {
        this.groupCount = groupCount
        this.groupLength = groupLength
        this.charset = charset
    }

    /**
     * Set custom character set
     */
    setCustomCharset(chars) {
        this.customCharset = chars
        CHAR_SETS.custom = chars
    }

    /**
     * Set clipboard text and prepare trials
     */
    setClipboardText(text, numTrials) {
        this.clipboardText = cleanClipboardText(text)
        this.clipboardTrials = splitTextForTrials(this.clipboardText, numTrials)
    }

    /**
     * Reset serial number for a new run
     */
    resetSerialNumber() {
        this.serialNumber = 1
    }

    /**
     * Generate the next target text
     */
    generate(trialIndex = 0) {
        let target = ''

        switch (this.mode) {
            case 'sprint':
                target = generateSprintExchange(this.serialNumber)
                this.serialNumber++
                break

            case 'sweepstakes':
                target = generateSweepstakesExchange(this.serialNumber)
                this.serialNumber++
                break

            case 'mixed':
                const mixCharset = this.charset === 'custom' ? 'custom' : this.charset
                target = generateMixedTarget(this.groupCount, this.groupLength, mixCharset)
                break

            case 'uniform':
                const uniCharset = this.charset === 'custom' ? 'custom' : this.charset
                target = generateUniformTarget(this.groupCount, this.groupLength, uniCharset)
                break

            case 'clipboard':
                if (this.clipboardTrials.length > 0) {
                    target = this.clipboardTrials[trialIndex % this.clipboardTrials.length]
                } else {
                    target = 'NO CLIPBOARD TEXT'
                }
                break

            default:
                target = generateSprintExchange(this.serialNumber)
                this.serialNumber++
        }

        return target
    }
}

// Export character sets for UI
export { CHAR_SETS, US_STATES, ARRL_SECTIONS, FIRST_NAMES, CALLSIGNS }
