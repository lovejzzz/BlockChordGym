Harmony Puzzle Game – Core Specification

Project Overview

This document outlines the core mechanics for an interactive harmonization game implemented as a web-based application (HTML). Players harmonize given melody notes by adding chords below them, using a MIDI keyboard for input.

Core Functionalities

Puzzle Information Provided:
	•	Key: Clearly stated for each puzzle (e.g., C Major)
	•	Chord: Clearly displayed for each puzzle (e.g., Dm7)
	•	Melody Note: Single note displayed clearly on the treble clef (ranging from G4 to G5)

Player Task:

Players harmonize by adding 3 notes below the given melody note, forming a 4-way close voicing playable by the right hand on piano. User will play all four notes at once.

Harmonization Rules:

Each puzzle uses the key’s diatonic scale universally, without explicit reference to modal scales.

Melody notes fall into three categories:

Melody Type	Harmonization Options (Melody always on top)
Chord Tone (within given chord)	4 chord tones (4+0) OR 3 chord tones + 1 scale tone (3+1)
Scale Tone (in key scale, not chord)	3 chord tones + 1 scale tone (3+1) OR 2 chord tones + 2 scale tones (2+2)
Non-Scale Tone (outside key scale)	2 chord tones + 1 scale tone + 1 non-scale tone (2+1+[1]) OR 2 chord tones + 2 non-scale tones (2+[2])

Gameplay Workflow
	1.	Puzzle displayed with: Key, Chord, Melody note.
	2.	Player views the melody note clearly placed on treble clef.
	3.	Player uses MIDI keyboard to input 3 notes below the given melody note.
	4.	The system immediately verifies the entered notes:
	•	Checks conformity to harmonization rules.
	•	Confirms intervals suitable for right-hand piano voicing (close position).
	5.	System provides feedback indicating correctness or prompting retry if incorrect.

Examples of Harmonization

Key: C Major (Scale: C D E F G A B)

1. Melody is Chord Tone
	•	Chord: Dm7 (D-F-A-C)
	•	Melody note: F
	•	Valid Input: F–D–C–A (4+0 chord tones)
	•	Valid Input: F–D–C–G (3 chord tones + 1 scale tone)

2. Melody is Scale Tone (not chord tone)
	•	Chord: G7 (G-B-D-F)
	•	Melody note: A
	•	Valid Input: A–F–D–B (3 chord tones + 1 scale tone)
	•	Valid Input: A–F–C–B (2 chord tones + 2 scale tones)

3. Melody is Non-Scale Tone
	•	Chord: Cmaj7 (C-E-G-B)
	•	Melody note: D#
	•	Valid Input: D#–B–G–E (2 chord + 1 scale + melody non-scale)
	•	Valid Input: D#–F#–B–G (2 chord + 2 non-scale tones)

MIDI Keyboard Interaction
	•	Player input captured via connected MIDI keyboard.
	•	The system registers note-on events and immediately evaluates the entered notes.
	•	Feedback provided visually and/or audibly upon verification of correctness.

Clef & Range
	•	The game strictly displays melody notes on the treble clef, range: G4 to G5.
	•	Harmonization notes entered by players should be below melody, falling typically within octave C4–G4.

UI Requirements (Minimal)
	•	Clear display of the Key, Chord, and single Melody note on treble clef.
	•	Immediate feedback upon chord completion.
	•	Simple indication of correct or incorrect attempts (color-coding or simple text messages).

Development Priority
	•	Initial prototype focuses purely on core functionality:
	•	Harmonization rule validation
	•	MIDI input handling
	•	Basic visual feedback for correctness


We don't need any sounds yet.

Note: Advanced features (animations, sound effects, scoring systems) are out of scope at this stage.

For right now, we only need major keys, and diatnoic chord like major7, minor7, and dominant7 and half-diminished7. Chord symbols are like Cmaj7, D-7, G7, B-7b5. 

