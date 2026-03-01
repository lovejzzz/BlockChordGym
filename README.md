# Block Chord Gym - Harmony Puzzle Game

A web-based harmony puzzle game where players harmonize melody notes by creating 4-way close voicings using a MIDI keyboard.

## How to Run

1. Open `index.html` in a modern web browser (Chrome, Firefox, or Edge recommended)
2. Connect your MIDI keyboard before or after opening the page
3. The game will automatically detect your MIDI device

## How to Play

1. Each puzzle shows:
   - **Key**: The major key for the puzzle
   - **Chord**: The chord to harmonize with
   - **Melody Note**: Displayed on the treble clef

2. Your task: Play 4 notes simultaneously on your MIDI keyboard:
   - The melody note (highest note)
   - 3 harmony notes below it

3. Harmonization rules depend on the melody note type:
   - **Chord Tone**: Use 4 chord tones OR 3 chord tones + 1 scale tone
   - **Scale Tone**: Use 3 chord tones + 1 scale tone OR 2 chord tones + 2 scale tones
   - **Non-Scale Tone**: Use 2 chord tones + 1 scale tone + melody OR 2 chord tones + 2 non-scale tones

4. All notes must be in close position (playable with right hand)

## Features

- Real-time MIDI input detection
- Visual notation display
- Immediate feedback on harmonization attempts
- Debug mode to see theory details
- Automatic progression to next puzzle on success

## Browser Requirements

- Modern browser with Web MIDI API support
- MIDI keyboard connected via USB

## Troubleshooting

- If MIDI isn't detected, try refreshing the page after connecting your keyboard
- Some browsers may require permission to access MIDI devices
- Debug mode shows detailed information about scales, chords, and played notes