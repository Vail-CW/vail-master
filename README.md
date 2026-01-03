# Vail Master

A web-based CW (Morse code) sending trainer inspired by Iambic Master. Practice your Morse code sending skills with real-time feedback and scoring.

## Features

- **Multiple Practice Modes**
  - **Sprint**: Practice contest-style exchanges (callsign, serial number, name, state)
  - **Sweepstakes**: ARRL Sweepstakes format exchanges
  - **Mixed**: Random groups of mixed characters
  - **Uniform**: Random groups of a single repeated character
  - **Clipboard**: Practice sending text from your clipboard
  - **Free Practice**: Freeform practice with no scoring

- **All Keyer Modes from Vail Repeater**
  - Straight Key / Cootie
  - Bug
  - ElBug
  - Single Dot
  - Ultimatic
  - Iambic (Plain, A, B)
  - Keyahead

- **Input Support**
  - MIDI devices (Vail adapter, N6ARA TinyMIDI)
  - Keyboard (Left/Right Ctrl for vband adapter, brackets, X/Z keys)
  - Touch buttons for mobile

- **Scoring System**
  - Iambic Master scoring formula
  - Efficiency tracking
  - Perfect trial streaks
  - Per-character accuracy analytics
  - Score history by mode and run length

- **Adaptive Morse Decoder**
  - Real-time decoding with scrolling echo display
  - Configurable buffer size and flush timeout
  - Works with any sending speed

## Running Locally

Vail Master is a static web application with no build step required. However, because it uses ES6 modules, it must be served over HTTP (not opened directly as a file).

### Option 1: Python HTTP Server

If you have Python installed:

```bash
cd vail-master
python -m http.server 8080
```

Then open http://localhost:8080 in your browser.

### Option 2: Node.js HTTP Server

If you have Node.js installed:

```bash
npx http-server -p 8080
```

Then open http://localhost:8080 in your browser.

### Option 3: Any Static Web Server

You can use any static web server (nginx, Apache, Caddy, etc.) to serve the files. Simply point the server's document root to the project directory.

## Deploying to a Web Server

Vail Master is designed for static hosting. Simply upload all files to your web server or static hosting service (Netlify, GitHub Pages, Vercel, etc.).

No build step is required - just serve the files as-is.

## Usage

1. Select your keyer mode and WPM
2. Choose a practice mode
3. Click "Start" to begin a scored run, or "Free Practice" for freeform practice
4. Key your response to match the target text
5. The decoder will show your input in real-time
6. When your echo matches the target, the trial completes and advances

### Keyboard Shortcuts for Keying

- **Left Ctrl**: Dit (dot)
- **Right Ctrl**: Dah (dash)
- **[** and **]**: Dit and Dah
- **X** and **Z**: Dit and Dah
- **Period** and **Slash**: Dit and Dah

### MIDI Input

Connect a Vail adapter or compatible MIDI device. The app will automatically detect it and show the device name in the header.

## Technology

Vail Master uses proven keying and decoding technology from [Vail Repeater](https://github.com/Vail-CW/vail-repeater):

- Full iambic keyer implementations (A, B, Ultimatic, etc.)
- MIDI and keyboard input handling
- Adaptive Morse decoder (morse-pro library)

## License

MIT License - See LICENSE file for details.

## Credits

- Inspired by Iambic Master by NA0N
- Keying and decoder technology from Vail Repeater
- morse-pro library by Stephen C. Phillips
