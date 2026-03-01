// Music Theory Module
const MusicTheory = {
    // Note names with enharmonic equivalents
    noteNames: ['C', 'C#/Db', 'D', 'D#/Eb', 'E', 'F', 'F#/Gb', 'G', 'G#/Ab', 'A', 'A#/Bb', 'B'],

    // Get MIDI note number from note name and octave
    noteToMidi(noteName, octave) {
        const noteIndex = this.noteNames.findIndex(n => n.includes(noteName));
        return 12 + (octave * 12) + noteIndex;
    },

    // Get note name from MIDI number
    midiToNote(midi, key = null) {
        const octave = Math.floor((midi - 12) / 12);
        const noteIndex = (midi - 12) % 12;
        let noteName = this.noteNames[noteIndex];

        // If key is provided, use proper enharmonic spelling
        if (key) {
            const sharpKeys = ['G', 'D', 'A', 'E', 'B', 'F#'];
            const flatKeys = ['F', 'Bb', 'Eb', 'Ab', 'Db'];

            if (sharpKeys.includes(key)) {
                // Use sharp spellings
                const sharpSpellings = {
                    1: 'C#', 3: 'D#', 6: 'F#', 8: 'G#', 10: 'A#'
                };
                if (sharpSpellings[noteIndex]) {
                    noteName = sharpSpellings[noteIndex];
                }
            } else if (flatKeys.includes(key)) {
                // Use flat spellings
                const flatSpellings = {
                    1: 'Db', 3: 'Eb', 6: 'Gb', 8: 'Ab', 10: 'Bb'
                };
                if (flatSpellings[noteIndex]) {
                    noteName = flatSpellings[noteIndex];
                }
            }
        }

        return { noteName, octave, midi };
    },

    // Get major scale notes for a given key
    getMajorScale(key) {
        const scalePattern = [0, 2, 4, 5, 7, 9, 11]; // Major scale intervals
        const noteToIndex = {
            'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4,
            'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9,
            'A#': 10, 'Bb': 10, 'B': 11
        };
        const keyIndex = noteToIndex[key];
        return scalePattern.map(interval => (keyIndex + interval) % 12);
    },

    // Get chord tones for a given chord
    getChordTones(chordSymbol) {
        // Parse chord symbol (e.g., "Cmaj7", "D-7", "G7", "B-7b5")
        let root = chordSymbol[0];
        let quality = '';
        let rootIndex = -1;

        // Handle accidentals
        if (chordSymbol.length > 1 && (chordSymbol[1] === '#' || chordSymbol[1] === 'b')) {
            root = chordSymbol.substring(0, 2);
            quality = chordSymbol.substring(2);
        } else {
            quality = chordSymbol.substring(1);
        }

        // Normalize enharmonic equivalents
        const enharmonicMap = {
            'E#': 'F', 'B#': 'C', 'Fb': 'E', 'Cb': 'B'
        };
        if (enharmonicMap[root]) {
            root = enharmonicMap[root];
        }

        // Find root index - need exact match
        const noteToIndex = {
            'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4,
            'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9,
            'A#': 10, 'Bb': 10, 'B': 11
        };

        rootIndex = noteToIndex[root];

        let intervals = [];
        if (quality.includes('maj7')) {
            intervals = [0, 4, 7, 11]; // Major 7th
        } else if (quality.includes('-7b5') || quality.includes('ø7')) {
            intervals = [0, 3, 6, 10]; // Half-diminished 7th
        } else if (quality.includes('-7') || quality.includes('m7')) {
            intervals = [0, 3, 7, 10]; // Minor 7th
        } else if (quality === '7') {
            intervals = [0, 4, 7, 10]; // Dominant 7th
        }

        return intervals.map(interval => (rootIndex + interval) % 12);
    },

    // Check if a note is in a scale
    isNoteInScale(noteIndex, scaleNotes) {
        return scaleNotes.includes(noteIndex % 12);
    },

    // Check if a note is a chord tone
    isChordTone(noteIndex, chordTones) {
        return chordTones.includes(noteIndex % 12);
    }
};

// MIDI Handler Module
const MIDIHandler = {
    midiAccess: null,
    activeNotes: new Set(),
    noteOnCallback: null,

    async init() {
        try {
            if (navigator.requestMIDIAccess) {
                this.midiAccess = await navigator.requestMIDIAccess();
                this.setupMIDI();
                return true;
            } else {
                console.error('Web MIDI API not supported');
                return false;
            }
        } catch (error) {
            console.error('Failed to get MIDI access:', error);
            return false;
        }
    },

    setupMIDI() {
        const inputs = this.midiAccess.inputs.values();
        for (let input of inputs) {
            input.onmidimessage = this.handleMIDIMessage.bind(this);
        }

        this.midiAccess.onstatechange = (e) => {
            if (e.port.type === 'input') {
                if (e.port.state === 'connected') {
                    e.port.onmidimessage = this.handleMIDIMessage.bind(this);
                    UI.updateMIDIStatus(true);
                } else {
                    UI.updateMIDIStatus(false);
                }
            }
        };

        // Check if any device is connected
        if (this.midiAccess.inputs.size > 0) {
            UI.updateMIDIStatus(true);
        }
    },

    handleMIDIMessage(message) {
        const [status, note, velocity] = message.data;
        const channel = status & 0x0f;
        const command = status & 0xf0;

        if (command === 0x90 && velocity > 0) { // Note on
            this.activeNotes.add(note);
            if (this.noteChangeCallback) {
                this.noteChangeCallback(Array.from(this.activeNotes));
            }
            if (this.activeNotes.size === 4 && this.noteOnCallback) {
                this.noteOnCallback(Array.from(this.activeNotes));
            }
        } else if (command === 0x80 || (command === 0x90 && velocity === 0)) { // Note off
            this.activeNotes.delete(note);
            if (this.noteChangeCallback) {
                this.noteChangeCallback(Array.from(this.activeNotes));
            }
        }
    },

    setNoteOnCallback(callback) {
        this.noteOnCallback = callback;
    },

    setNoteChangeCallback(callback) {
        this.noteChangeCallback = callback;
    },

    clearActiveNotes() {
        this.activeNotes.clear();
    }
};

// Microphone API Handler (Polyphonic Pitch Detection)
const MicHandler = {
    audioContext: null,
    analyser: null,
    microphone: null,
    isListening: false,
    activeNotes: new Set(),
    noteOnCallback: null,
    noteChangeCallback: null,
    animationId: null,

    async init() {
        const micStatus = document.getElementById('micStatus');

        if (this.isListening) {
            this.stop();
            return false;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.analyser = this.audioContext.createAnalyser();

            // High FFT size for better frequency resolution (essential for chords)
            this.analyser.fftSize = 16384;

            this.microphone = this.audioContext.createMediaStreamSource(stream);
            this.microphone.connect(this.analyser);

            this.isListening = true;
            this.updateStatusUI(true);
            this.detectPitches();
            return true;
        } catch (err) {
            console.error('Error accessing microphone:', err);
            alert('Microphone access denied or unavailable.');
            this.updateStatusUI(false);
            return false;
        }
    },

    stop() {
        if (this.animationId) cancelAnimationFrame(this.animationId);
        if (this.audioContext) this.audioContext.close();
        if (this.microphone && this.microphone.mediaStream) {
            this.microphone.mediaStream.getTracks().forEach(track => track.stop());
        }
        this.isListening = false;
        this.activeNotes.clear();
        this.updateStatusUI(false);
    },

    updateStatusUI(connected) {
        const status = document.getElementById('micStatus');
        const statusText = status.querySelector('.status-text');
        if (connected) {
            status.className = 'connected';
            statusText.textContent = 'Mic On';
        } else {
            status.className = 'disconnected';
            statusText.textContent = 'Mic Off';
        }
    },

    setNoteOnCallback(callback) {
        this.noteOnCallback = callback;
    },

    setNoteChangeCallback(callback) {
        this.noteChangeCallback = callback;
    },

    clearActiveNotes() {
        this.activeNotes.clear();
    },

    detectPitches() {
        if (!this.isListening) return;

        const bufferLength = this.analyser.frequencyBinCount;
        const dataArray = new Float32Array(bufferLength);
        this.analyser.getFloatFrequencyData(dataArray);

        // Standardize decibel threshold
        const dbThreshold = -65;
        const peaks = [];

        for (let i = 1; i < bufferLength - 1; i++) {
            if (dataArray[i] > dbThreshold && dataArray[i] > dataArray[i - 1] && dataArray[i] > dataArray[i + 1]) {
                const freq = i * this.audioContext.sampleRate / this.analyser.fftSize;

                // Filter highly impractical frequencies (below piano range or above practical range)
                if (freq > 25 && freq < 4500) {
                    peaks.push({ freq, volume: dataArray[i] });
                }
            }
        }

        // Sort by volume
        peaks.sort((a, b) => b.volume - a.volume);

        // Filter out harmonics (rough approximation: if a peak is an integer multiple of a stronger, lower peak)
        const filteredNotes = new Set();

        for (const peak of peaks) {
            let isHarmonic = false;
            for (const fundamental of filteredNotes) {
                const ratio = peak.freq / fundamental.freq;
                // Check if it's close to an integer multiple (1st, 2nd, 3rd, 4th harmonic)
                if (Math.abs(Math.round(ratio) - ratio) < 0.05 && ratio < 6) {
                    isHarmonic = true;
                    break;
                }
            }
            if (!isHarmonic) {
                // Convert frequency to MIDI
                const midiNote = Math.round(12 * Math.log2(peak.freq / 440) + 69);
                filteredNotes.add({ freq: peak.freq, midi: midiNote, volume: peak.volume });
            }
            // Stop if we found a reasonable max cluster of notes, or check top 15 peaks
            if (filteredNotes.size > 6) break;
        }

        // Isolate the detected MIDI numbers
        const detectedMidiArr = Array.from(filteredNotes).map(n => n.midi).slice(0, 4);

        // Check if notes changed
        const newNotesSet = new Set(detectedMidiArr);

        // Simple debouncing: Only update if the arrays are different and we have notes
        if (this.hasNotesChanged(this.activeNotes, newNotesSet)) {
            this.activeNotes = newNotesSet;

            const noteArr = Array.from(this.activeNotes);
            if (this.noteChangeCallback) {
                this.noteChangeCallback(noteArr);
            }

            if (this.activeNotes.size === 4 && this.noteOnCallback) {
                this.noteOnCallback(noteArr);
            }
        }

        this.animationId = requestAnimationFrame(this.detectPitches.bind(this));
    },

    hasNotesChanged(oldSet, newSet) {
        if (oldSet.size !== newSet.size) return true;
        for (let note of oldSet) {
            if (!newSet.has(note)) return true;
        }
        return false;
    }
};

// Notation Renderer Module
const NotationRenderer = {
    renderer: null,
    context: null,
    stave: null,

    init(canvasId) {
        const canvas = document.getElementById(canvasId);
        this.renderer = new Vex.Flow.Renderer(canvas, Vex.Flow.Renderer.Backends.CANVAS);
        this.renderer.resize(800, 600);
        this.context = this.renderer.getContext();
        this.context.scale(1.6, 1.6); // Scale up everything by 60%
    },

    render(melodyNote, key = 'C', chord = '', playedNotes = [], isCorrect = false, showAnswers = false) {
        // Clear the canvas
        const canvas = this.context.canvas;
        this.context.clearRect(0, 0, canvas.width, canvas.height);

        // Create a stave with treble clef and key signature
        this.stave = new Vex.Flow.Stave(50, 80, 400);
        this.stave.addClef('treble').addKeySignature(key);
        this.stave.setContext(this.context).draw();

        if (showAnswers) {
            // Answers will be rendered separately
            return;
        } else {
            // Normal rendering
            this.renderNormalChord(melodyNote, key, playedNotes, isCorrect, chord);
        }
    },

    renderNormalChord(melodyNote, key, playedNotes, isCorrect, chord) {
        // Prepare all notes to display
        const allNotes = playedNotes.length > 0
            ? [melodyNote, ...playedNotes.filter(n => n !== melodyNote)].sort((a, b) => a - b)
            : [melodyNote];

        // Fix enharmonic spelling for adjacent notes
        const noteInfos = this.fixEnharmonicSpelling(allNotes, key);

        // Create notes for display
        const notes = [];
        if (playedNotes.length === 0) {
            // Just show melody note
            const note = new Vex.Flow.StaveNote({
                clef: 'treble',
                keys: [noteInfos[0].key],
                duration: 'w'
            });
            if (noteInfos[0].accidental) {
                const accidental = new Vex.Flow.Accidental(noteInfos[0].accidental);
                note.addModifier(accidental, 0);
            }
            note.setStyle({ fillStyle: '#333' });
            notes.push(note);
        } else {
            // Show chord with all notes
            const chordNote = new Vex.Flow.StaveNote({
                clef: 'treble',
                keys: noteInfos.map(n => n.key),
                duration: 'w'
            });

            // Add accidentals
            noteInfos.forEach((noteInfo, index) => {
                if (noteInfo.accidental) {
                    const accidental = new Vex.Flow.Accidental(noteInfo.accidental);
                    chordNote.addModifier(accidental, index);
                }
            });

            // Color based on correctness
            if (isCorrect) {
                chordNote.setStyle({ fillStyle: '#10b981', strokeStyle: '#10b981' });
            } else if (playedNotes.length === 4) {
                chordNote.setStyle({ fillStyle: '#ef4444', strokeStyle: '#ef4444' });
            } else {
                chordNote.setStyle({ fillStyle: '#6b7280', strokeStyle: '#6b7280' });
            }

            notes.push(chordNote);
        }

        // Create voice and format
        const voice = new Vex.Flow.Voice({ num_beats: 4, beat_value: 4 });
        voice.addTickables(notes);

        // Format and draw with custom positioning
        const formatter = new Vex.Flow.Formatter();
        formatter.joinVoices([voice]).format([voice], 300); // More space for positioning

        // Set the note position much further right
        notes[0].setStave(this.stave);
        notes[0].setXShift(120); // Large shift to the right

        // Apply accidental positioning AFTER formatting
        if (notes[0] instanceof Vex.Flow.StaveNote) {
            const modifiers = notes[0].getModifiers();
            modifiers.forEach(modifier => {
                if (modifier instanceof Vex.Flow.Accidental) {
                    modifier.setXShift(-20); // Move closer to the note
                }
            });
        }

        // Draw the voice
        voice.draw(this.context, this.stave);

        // Draw chord symbol aligned with the note
        if (chord) {
            // Apply the 120 shift that we manually assigned to notes[0] earlier
            const noteX = notes[0].getAbsoluteX() + 120;
            this.context.save();
            this.context.font = 'bold 36px Arial';
            this.context.fillStyle = '#333';
            this.context.textAlign = 'center';
            this.context.fillText(chord, noteX, 50);
            this.context.restore();
        }

        // Animate correct answer
        if (isCorrect) {
            this.animateCorrect();
        }
    },

    renderAnswers(melodyNote, key, options) {
        // Clear the canvas
        const canvas = this.context.canvas;
        this.context.clearRect(0, 0, canvas.width, canvas.height);

        // Calculate measures needed (2 options per measure)
        const measuresNeeded = Math.ceil(options.length / 2);
        const staveWidth = 440;
        const staveHeight = 110;
        const startX = 30;
        let currentY = 20;

        // Render each measure
        for (let measure = 0; measure < measuresNeeded; measure++) {
            const measureOptions = options.slice(measure * 2, (measure + 1) * 2);

            // Create stave for this measure
            const stave = new Vex.Flow.Stave(startX, currentY, staveWidth);
            if (measure === 0) {
                stave.addClef('treble').addKeySignature(key);
            } else {
                stave.addKeySignature(key);
            }
            stave.setContext(this.context).draw();

            // Create notes for this measure
            const notes = [];
            const colors = ['#2563eb', '#7c3aed', '#dc2626', '#059669', '#ea580c', '#0891b2'];

            measureOptions.forEach((option, index) => {
                const optionNotes = option.sort((a, b) => a - b);
                const noteInfos = this.fixEnharmonicSpelling(optionNotes, key);

                const chord = new Vex.Flow.StaveNote({
                    clef: 'treble',
                    keys: noteInfos.map(n => n.key),
                    duration: measureOptions.length === 1 ? 'w' : '2'
                });

                // Add accidentals
                noteInfos.forEach((noteInfo, noteIndex) => {
                    if (noteInfo.accidental) {
                        const accidental = new Vex.Flow.Accidental(noteInfo.accidental);
                        chord.addModifier(accidental, noteIndex);
                    }
                });

                const colorIndex = (measure * 2 + index) % colors.length;
                chord.setStyle({ fillStyle: colors[colorIndex], strokeStyle: colors[colorIndex] });
                notes.push(chord);
            });

            // Create voice and render
            const voice = new Vex.Flow.Voice({ num_beats: 4, beat_value: 4 });
            voice.addTickables(notes);

            const formatter = new Vex.Flow.Formatter();
            formatter.joinVoices([voice]).format([voice], staveWidth - 80);
            voice.draw(this.context, stave);

            // Add labels
            this.context.save();
            this.context.font = '13px Arial';
            measureOptions.forEach((_, index) => {
                const labelX = startX + 110 + (index * 170);
                const labelY = currentY + staveHeight - 10;
                const colorIndex = (measure * 2 + index) % colors.length;
                this.context.fillStyle = colors[colorIndex];
                this.context.fillText(`Option ${measure * 2 + index + 1}`, labelX, labelY);
            });
            this.context.restore();

            currentY += staveHeight + 10;
        }
    },

    animateCorrect() {
        // Simple visual indication without complex animation
        // The green color is already enough visual feedback
        return;
    },

    fixEnharmonicSpelling(midiNotes, key) {
        const noteInfos = [];
        const sortedNotes = [...midiNotes].sort((a, b) => a - b);

        for (let i = 0; i < sortedNotes.length; i++) {
            const midi = sortedNotes[i];
            let noteInfo = this.midiToVexNote(midi, key);

            // Check for adjacent semitones
            if (i > 0 && sortedNotes[i] - sortedNotes[i - 1] === 1) {
                // This note is a semitone above the previous one
                // Make sure they use different letter names
                const prevNote = noteInfos[i - 1];
                const prevLetter = prevNote.key.split('/')[0][0];
                const currLetter = noteInfo.key.split('/')[0][0];

                if (prevLetter === currLetter) {
                    // Same letter name, need to respell
                    noteInfo = this.respellNote(midi, noteInfo, false); // Use flat spelling
                }
            }

            // Also check with next note
            if (i < sortedNotes.length - 1 && sortedNotes[i + 1] - sortedNotes[i] === 1) {
                // Next note is a semitone above this one
                const nextMidi = sortedNotes[i + 1];
                const nextNoteInfo = this.midiToVexNote(nextMidi, key);
                const currLetter = noteInfo.key.split('/')[0][0];
                const nextLetter = nextNoteInfo.key.split('/')[0][0];

                if (currLetter === nextLetter) {
                    // Same letter name, respell current note
                    noteInfo = this.respellNote(midi, noteInfo, true); // Use sharp spelling
                }
            }

            noteInfos.push(noteInfo);
        }

        return noteInfos;
    },

    respellNote(midi, originalNoteInfo, preferSharp) {
        const pitchClass = midi % 12;
        const octave = Math.floor(midi / 12) - 1;

        // Enharmonic respellings
        const enharmonics = {
            1: preferSharp ? { letter: 'c', acc: '#' } : { letter: 'd', acc: 'b' },
            3: preferSharp ? { letter: 'd', acc: '#' } : { letter: 'e', acc: 'b' },
            6: preferSharp ? { letter: 'f', acc: '#' } : { letter: 'g', acc: 'b' },
            8: preferSharp ? { letter: 'g', acc: '#' } : { letter: 'a', acc: 'b' },
            10: preferSharp ? { letter: 'a', acc: '#' } : { letter: 'b', acc: 'b' }
        };

        if (enharmonics[pitchClass]) {
            const spelling = enharmonics[pitchClass];
            return {
                key: `${spelling.letter}/${octave}`,
                accidental: spelling.acc
            };
        }

        return originalNoteInfo;
    },

    midiToVexNote(midi, key) {
        // Basic note positions (without accidentals)
        const notePositions = {
            0: 'c', 2: 'd', 4: 'e', 5: 'f', 7: 'g', 9: 'a', 11: 'b'
        };

        const octave = Math.floor(midi / 12) - 1;
        const pitchClass = midi % 12;

        // Determine if this note needs an accidental based on key
        const keySignatures = {
            'C': [],
            'G': ['F#'], 'D': ['F#', 'C#'], 'A': ['F#', 'C#', 'G#'],
            'E': ['F#', 'C#', 'G#', 'D#'], 'B': ['F#', 'C#', 'G#', 'D#', 'A#'],
            'F#': ['F#', 'G#', 'A#', 'B', 'C#', 'D#', 'F'],  // Changed E# to F
            'F': ['Bb'], 'Bb': ['Bb', 'Eb'], 'Eb': ['Bb', 'Eb', 'Ab'],
            'Ab': ['Bb', 'Eb', 'Ab', 'Db'], 'Db': ['Bb', 'Eb', 'Ab', 'Db', 'Gb']
        };

        const keySig = keySignatures[key] || [];
        let noteLetter, accidental = null;

        // For natural notes
        if (notePositions[pitchClass]) {
            noteLetter = notePositions[pitchClass];
            // Check if this note should be sharp/flat in the key
            const noteNameCap = noteLetter.toUpperCase();
            const hasSharp = keySig.some(n => n.startsWith(noteNameCap) && n.includes('#'));
            const hasFlat = keySig.some(n => n.startsWith(noteNameCap) && n.includes('b'));

            if (!hasSharp && !hasFlat) {
                // Natural note, no accidental needed
            } else {
                // This natural cancels the key signature
                accidental = 'n';
            }
        } else {
            // Accidental notes - determine enharmonic spelling based on key
            const sharpKeys = ['G', 'D', 'A', 'E', 'B', 'F#'];
            const useSharp = sharpKeys.includes(key);

            const accidentalMappings = {
                1: useSharp ? { letter: 'c', acc: '#' } : { letter: 'd', acc: 'b' },
                3: useSharp ? { letter: 'd', acc: '#' } : { letter: 'e', acc: 'b' },
                6: useSharp ? { letter: 'f', acc: '#' } : { letter: 'g', acc: 'b' },
                8: useSharp ? { letter: 'g', acc: '#' } : { letter: 'a', acc: 'b' },
                10: useSharp ? { letter: 'a', acc: '#' } : { letter: 'b', acc: 'b' }
            };

            const mapping = accidentalMappings[pitchClass];
            noteLetter = mapping.letter;
            const noteNameCap = noteLetter.toUpperCase();

            // Check if this accidental is already in the key signature
            const accidentalInKey = keySig.some(n =>
                n.startsWith(noteNameCap) &&
                n.includes(mapping.acc)
            );

            // Only show accidental if it's not already in the key signature
            accidental = accidentalInKey ? null : mapping.acc;
        }

        return {
            key: `${noteLetter}/${octave}`,
            accidental: accidental
        };
    }
};

// Harmony Validator Module
const HarmonyValidator = {
    validateHarmonization(melodyMidi, playedNotes, keyNotes, chordTones) {
        // Check if exactly 4 notes are played
        if (playedNotes.length !== 4) {
            return { valid: false, reason: "Please play exactly 4 notes" };
        }

        // Check for duplicate pitch classes (no repeated notes including octaves)
        const pitchClasses = playedNotes.map(note => note % 12);
        const uniquePitchClasses = new Set(pitchClasses);
        if (uniquePitchClasses.size !== playedNotes.length) {
            return { valid: false, reason: "No repeated notes allowed (including octaves)" };
        }

        // Check for octave displacement
        const playedPitchClasses = playedNotes.map(n => n % 12);
        const melodyPitchClass = melodyMidi % 12;

        // Check if the played notes have the right pitch classes but wrong octaves
        if (playedPitchClasses.includes(melodyPitchClass)) {
            const sortedNotes = [...playedNotes].sort((a, b) => a - b);
            const highestNote = sortedNotes[sortedNotes.length - 1];

            if (highestNote !== melodyMidi) {
                // Check if it's the melody in wrong octave
                if (highestNote % 12 === melodyPitchClass) {
                    const octaveDiff = Math.floor((highestNote - melodyMidi) / 12);
                    if (octaveDiff > 0) {
                        return {
                            valid: false,
                            reason: `Notes are correct but ${octaveDiff} octave${octaveDiff > 1 ? 's' : ''} too high. Play lower!`,
                            octaveError: true
                        };
                    } else if (octaveDiff < 0) {
                        return {
                            valid: false,
                            reason: `Notes are correct but ${Math.abs(octaveDiff)} octave${Math.abs(octaveDiff) > 1 ? 's' : ''} too low. Play higher!`,
                            octaveError: true
                        };
                    }
                }
                return { valid: false, reason: "Melody must be the highest note" };
            }
        } else {
            return { valid: false, reason: "Melody note not found in played notes" };
        }

        // Remove melody from played notes for analysis
        const harmonyNotes = playedNotes.filter(n => n !== melodyMidi);

        // Check close voicing (all notes within reasonable range for right hand)
        const range = Math.max(...playedNotes) - Math.min(...playedNotes);
        if (range > 15) { // More than an octave + minor third
            return { valid: false, reason: "Notes must be in close position for right hand" };
        }

        // Categorize melody note
        const melodyNoteIndex = melodyMidi % 12;
        const isChordTone = MusicTheory.isChordTone(melodyNoteIndex, chordTones);
        const isScaleTone = MusicTheory.isNoteInScale(melodyNoteIndex, keyNotes);

        // Count chord tones, scale tones, and non-scale tones in harmony
        let chordToneCount = 0;
        let scaleToneCount = 0;
        let nonScaleToneCount = 0;

        harmonyNotes.forEach(note => {
            const noteIndex = note % 12;
            if (MusicTheory.isChordTone(noteIndex, chordTones)) {
                chordToneCount++;
            } else if (MusicTheory.isNoteInScale(noteIndex, keyNotes)) {
                scaleToneCount++;
            } else {
                nonScaleToneCount++;
            }
        });

        // Validate based on melody type
        let isValid = false;
        let validationType = "";

        if (isChordTone) {
            // Melody is chord tone: 4+0 or 3+1
            // 4+0: All 4 notes are chord tones (including melody)
            if (chordToneCount === 3 && scaleToneCount === 0 && nonScaleToneCount === 0) {
                isValid = true;
                validationType = "4CT";
            }
            // 3+1: 3 chord tones (including melody) + 1 scale tone
            if (chordToneCount === 2 && scaleToneCount === 1 && nonScaleToneCount === 0) {
                isValid = true;
                validationType = "3CT + 1ST";
            }
        } else if (isScaleTone) {
            // Melody is scale tone (not chord tone): 3+1 or 2+2
            // 3+1: 3 chord tones + melody (which is the scale tone)
            if (chordToneCount === 3 && scaleToneCount === 0 && nonScaleToneCount === 0) {
                isValid = true;
                validationType = "3CT + 1ST";
            }
            // 2+2: 2 chord tones + 1 other scale tone + melody scale tone
            if (chordToneCount === 2 && scaleToneCount === 1 && nonScaleToneCount === 0) {
                isValid = true;
                validationType = "2CT + 2ST";
            }
        } else {
            // Melody is non-scale tone: 2+1+[1] or 2+[2]
            // 2+1+[1]: 2 chord tones + 1 scale tone + melody (non-scale)
            if (chordToneCount === 2 && scaleToneCount === 1 && nonScaleToneCount === 0) {
                isValid = true;
                validationType = "2CT + 1ST + [1NST]";
            }
            // 2+[2]: 2 chord tones + 1 other non-scale + melody non-scale
            if (chordToneCount === 2 && scaleToneCount === 0 && nonScaleToneCount === 1) {
                isValid = true;
                validationType = "2CT + [2NST]";
            }
        }

        if (isValid) {
            return { valid: true, type: validationType };
        }

        // Before rejecting, check if the harmonization would be correct in a different octave
        // Try shifting all notes up/down by octaves and check again
        for (let octaveShift = -2; octaveShift <= 2; octaveShift++) {
            if (octaveShift === 0) continue;

            const shiftedNotes = playedNotes.map(n => n + (octaveShift * 12));
            if (shiftedNotes.includes(melodyMidi)) {
                // Re-validate with shifted notes
                const result = this.validateHarmonization(melodyMidi, shiftedNotes, keyNotes, chordTones);
                if (result.valid && !result.octaveError) {
                    const direction = octaveShift > 0 ? 'higher' : 'lower';
                    const absShift = Math.abs(octaveShift);
                    return {
                        valid: false,
                        reason: `Correct notes but wrong octave! Play ${absShift} octave${absShift > 1 ? 's' : ''} ${direction}.`,
                        octaveError: true
                    };
                }
            }
        }

        // Create simplified error message
        let expected = "";
        let played = "Melody";

        // Build expected string
        if (isChordTone) {
            expected = "Melody + 3 CT OR Melody + 2 CT + 1 ST";
        } else if (isScaleTone) {
            expected = "Melody + 3 CT OR Melody + 2 CT + 1 ST";
        } else {
            expected = "Melody + 2 CT + 1 ST OR Melody + 2 CT + 1 NST";
        }

        // Build played string
        if (chordToneCount > 0) played += ` + ${chordToneCount} CT`;
        if (scaleToneCount > 0) played += ` + ${scaleToneCount} ST`;
        if (nonScaleToneCount > 0) played += ` + ${nonScaleToneCount} NST`;

        const errorMessage = `Expected: ${expected}\nYou played: ${played}`;

        return { valid: false, reason: errorMessage };
    }
};

// Settings Module
const Settings = {
    allowedKeys: ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'F', 'Bb', 'Eb', 'Ab', 'Db'],
    allowedChordTypes: ['maj7', '-7', '7', '-7b5'],
    allowedMelodyTypes: ['CT', 'NCT', 'NST'], // CT = Chord Tone, NCT = Non-Chord Tone (scale), NST = Non-Scale Tone

    loadFromUI() {
        // Get selected keys
        this.allowedKeys = Array.from(document.querySelectorAll('#keysGroup input:checked'))
            .map(cb => cb.value);

        // Get selected chord types
        this.allowedChordTypes = Array.from(document.querySelectorAll('#chordTypesGroup input:checked'))
            .map(cb => cb.value);

        // Get selected melody types
        this.allowedMelodyTypes = Array.from(document.querySelectorAll('#melodyTypesGroup input:checked'))
            .map(cb => cb.value);

        // Validate settings
        if (this.allowedKeys.length === 0) {
            alert('Please select at least one key');
            return false;
        }
        if (this.allowedChordTypes.length === 0) {
            alert('Please select at least one chord type');
            return false;
        }
        if (this.allowedMelodyTypes.length === 0) {
            alert('Please select at least one melody type');
            return false;
        }

        return true;
    }
};

// Puzzle Generator Module
const PuzzleGenerator = {
    chordQualities: ['maj7', '-7', '7', '-7b5'],

    generatePuzzle() {
        // Keep generating until we get a valid puzzle based on settings
        let attempts = 0;
        while (attempts < 100) {
            attempts++;

            // Select random key from allowed keys
            const key = Settings.allowedKeys[Math.floor(Math.random() * Settings.allowedKeys.length)];
            const scale = MusicTheory.getMajorScale(key);

            // Generate diatonic chord with allowed chord type
            const scaleDegree = Math.floor(Math.random() * 7);
            const chordRoot = this.getScaleDegreeNote(key, scaleDegree);
            const chordQuality = this.getDiatonicChordQuality(scaleDegree);

            // Check if this chord quality is allowed
            if (!Settings.allowedChordTypes.includes(chordQuality)) {
                continue;
            }

            let chord = chordRoot + chordQuality;

            // Normalize chord name for display (E# -> F, etc.)
            const enharmonicMap = {
                'E#': 'F', 'B#': 'C', 'Fb': 'E', 'Cb': 'B'
            };
            for (const [from, to] of Object.entries(enharmonicMap)) {
                if (chord.startsWith(from)) {
                    chord = chord.replace(from, to);
                }
            }
            const chordTones = MusicTheory.getChordTones(chord);

            // Select melody note (G4 to G5)
            const melodyOptions = [67, 69, 71, 72, 74, 76, 77, 79];
            const melodyNote = melodyOptions[Math.floor(Math.random() * melodyOptions.length)];

            // Check melody type
            const melodyNoteIndex = melodyNote % 12;
            const isChordTone = MusicTheory.isChordTone(melodyNoteIndex, chordTones);
            const isScaleTone = MusicTheory.isNoteInScale(melodyNoteIndex, scale);

            let melodyType;
            if (isChordTone) melodyType = 'CT';
            else if (isScaleTone) melodyType = 'NCT';
            else melodyType = 'NST';

            // Check if this melody type is allowed
            if (!Settings.allowedMelodyTypes.includes(melodyType)) {
                continue;
            }

            return {
                key,
                chord,
                melodyNote,
                scale,
                chordTones
            };
        }

        // Fallback - return any valid puzzle
        const key = Settings.allowedKeys[0] || 'C';
        const scale = MusicTheory.getMajorScale(key);
        const chord = key + 'maj7';

        return {
            key,
            chord,
            melodyNote: 72, // C5
            scale,
            chordTones: MusicTheory.getChordTones(chord)
        };
    },

    getScaleDegreeNote(key, degree) {
        // Map of keys to their scale notes
        // Using enharmonic equivalents for simplicity: E# -> F, B# -> C, Fb -> E, Cb -> B
        const majorScales = {
            'C': ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
            'G': ['G', 'A', 'B', 'C', 'D', 'E', 'F#'],
            'D': ['D', 'E', 'F#', 'G', 'A', 'B', 'C#'],
            'A': ['A', 'B', 'C#', 'D', 'E', 'F#', 'G#'],
            'E': ['E', 'F#', 'G#', 'A', 'B', 'C#', 'D#'],
            'B': ['B', 'C#', 'D#', 'E', 'F#', 'G#', 'A#'],
            'F#': ['F#', 'G#', 'A#', 'B', 'C#', 'D#', 'F'],  // Changed E# to F
            'F': ['F', 'G', 'A', 'Bb', 'C', 'D', 'E'],
            'Bb': ['Bb', 'C', 'D', 'Eb', 'F', 'G', 'A'],
            'Eb': ['Eb', 'F', 'G', 'Ab', 'Bb', 'C', 'D'],
            'Ab': ['Ab', 'Bb', 'C', 'Db', 'Eb', 'F', 'G'],
            'Db': ['Db', 'Eb', 'F', 'Gb', 'Ab', 'Bb', 'C']
        };

        return majorScales[key][degree];
    },

    getDiatonicChordQuality(degree) {
        const qualities = ['maj7', '-7', '-7', 'maj7', '7', '-7', '-7b5'];
        return qualities[degree];
    }
};

// UI Module
const UI = {
    updatePuzzleDisplay() {
        // Key display removed from UI
    },

    showFeedback(message, isCorrect, autoAdvance = true) {
        const feedback = document.getElementById('feedback');
        feedback.innerHTML = message.replace(/\n/g, '<br>');
        feedback.className = isCorrect ? 'correct' : 'incorrect';

        if (!autoAdvance) {
            // Clear message after 3 seconds without advancing
            setTimeout(() => {
                feedback.innerHTML = '';
            }, 3000);
        }
    },

    updateMIDIStatus(connected) {
        const status = document.getElementById('midiStatus');
        const statusText = status.querySelector('.status-text');

        if (connected) {
            status.className = 'connected';
            statusText.textContent = 'MIDI Connected';
        } else {
            status.className = 'disconnected';
            statusText.textContent = 'No MIDI';
        }
    },

    updateDebugInfo(info) {
        const debug = document.getElementById('debugInfo');
        debug.innerHTML = info;
    }
};

// Main Game Controller
const Game = {
    currentPuzzle: null,
    debugMode: false,
    correctTimeout: null,
    showingAnswer: false,
    progressInterval: null,
    progressStartTime: null,

    async init() {
        // Initialize modules
        NotationRenderer.init('notationCanvas');

        // Set up MIDI
        const midiConnected = await MIDIHandler.init();
        if (midiConnected) {
            MIDIHandler.setNoteOnCallback(this.handleNotesPlayed.bind(this));
            MIDIHandler.setNoteChangeCallback(this.handleNoteChange.bind(this));
        }

        // Set up Microphone handlers
        document.getElementById('micStatus').addEventListener('click', async () => {
            const isConnected = await MicHandler.init();
            if (isConnected) {
                MicHandler.setNoteOnCallback(this.handleNotesPlayed.bind(this));
                MicHandler.setNoteChangeCallback(this.handleNoteChange.bind(this));
            }
        });

        // Set up event listeners
        document.getElementById('newPuzzle').addEventListener('click', () => this.nextPuzzle());
        document.getElementById('toggleDebug').addEventListener('click', () => this.toggleDebug());
        document.getElementById('showAnswer').addEventListener('click', () => this.showAnswer());
        document.getElementById('applySettings').addEventListener('click', () => {
            if (Settings.loadFromUI()) {
                this.nextPuzzle();
                UI.showFeedback('Settings applied!', true, false); // Don't auto-advance
                // Also close the drawer when applied
                closeSettings();
            }
        });

        // Settings drawer logic
        const openSettingsBtn = document.getElementById('openSettingsBtn');
        const closeSettingsBtn = document.getElementById('closeSettingsBtn');
        const settingsPanel = document.getElementById('settingsPanel');
        const settingsOverlay = document.getElementById('settingsOverlay');

        const openSettings = () => {
            settingsPanel.classList.add('open');
            settingsOverlay.classList.add('open');
        };

        const closeSettings = () => {
            settingsPanel.classList.remove('open');
            settingsOverlay.classList.remove('open');
        };

        openSettingsBtn.addEventListener('click', openSettings);
        closeSettingsBtn.addEventListener('click', closeSettings);
        settingsOverlay.addEventListener('click', closeSettings);

        // Set up select all checkboxes
        this.setupSelectAllCheckbox('selectAllKeys', 'keysGroup');
        this.setupSelectAllCheckbox('selectAllChords', 'chordTypesGroup');
        this.setupSelectAllCheckbox('selectAllMelody', 'melodyTypesGroup');

        // Generate first puzzle
        this.nextPuzzle();
    },

    nextPuzzle() {
        console.log('nextPuzzle() called');

        // Clear any pending timeout and progress
        this.hideProgressIndicator();
        if (this.correctTimeout) {
            console.log('Clearing existing timeout');
            clearTimeout(this.correctTimeout);
            this.correctTimeout = null;
        }

        // Hide answer if showing
        if (this.showingAnswer) {
            this.showingAnswer = false;
            document.getElementById('showAnswer').textContent = 'Show Answer';
        }

        this.currentPuzzle = PuzzleGenerator.generatePuzzle();
        console.log('Generated new puzzle:', this.currentPuzzle);

        UI.updatePuzzleDisplay(this.currentPuzzle);
        NotationRenderer.render(this.currentPuzzle.melodyNote, this.currentPuzzle.key, this.currentPuzzle.chord);
        MIDIHandler.clearActiveNotes();
        MicHandler.clearActiveNotes();
        UI.showFeedback('', false);

        if (this.debugMode) {
            this.updateDebug();
        }
    },

    handleNoteChange(notes) {
        if (!this.currentPuzzle) return;

        // Clear progress and timeout if we don't have exactly 4 notes
        if (notes.length !== 4) {
            this.hideProgressIndicator();
            if (this.correctTimeout) {
                console.log('Clearing timeout due to note change');
                clearTimeout(this.correctTimeout);
                this.correctTimeout = null;
            }
        }

        // Update the display with current notes
        NotationRenderer.render(
            this.currentPuzzle.melodyNote,
            this.currentPuzzle.key,
            this.currentPuzzle.chord,
            notes,
            false
        );

        if (this.debugMode) {
            this.updateDebug(notes);
        }
    },

    handleNotesPlayed(notes) {
        if (notes.length === 4 && this.currentPuzzle) {
            const result = HarmonyValidator.validateHarmonization(
                this.currentPuzzle.melodyNote,
                notes,
                this.currentPuzzle.scale,
                this.currentPuzzle.chordTones
            );

            if (result.valid) {
                // Show correct notes in green
                NotationRenderer.render(
                    this.currentPuzzle.melodyNote,
                    this.currentPuzzle.key,
                    this.currentPuzzle.chord,
                    notes,
                    true
                );

                UI.showFeedback(`Correct! ${result.type}`, true, false);

                // Show progress indicator and start countdown
                const holdDuration = MicHandler.isListening ? 600 : 2000;
                this.showProgressIndicator(holdDuration);

                console.log('Setting timeout for auto-advance...');
                this.correctTimeout = setTimeout(() => {
                    console.log('Auto-advancing to next puzzle...');
                    this.hideProgressIndicator();
                    this.nextPuzzle();
                }, holdDuration);
            } else {
                this.hideProgressIndicator();
                UI.showFeedback(result.reason, false, false);
            }

            if (this.debugMode) {
                this.updateDebug(notes);
            }
        }
    },

    toggleDebug() {
        this.debugMode = !this.debugMode;
        document.getElementById('debugInfo').style.display = this.debugMode ? 'block' : 'none';
        if (this.debugMode) {
            this.updateDebug();
        }
    },

    showAnswer() {
        if (!this.currentPuzzle) return;

        if (this.showingAnswer) {
            // Hide answer - go back to normal display
            this.showingAnswer = false;
            NotationRenderer.render(this.currentPuzzle.melodyNote, this.currentPuzzle.key, this.currentPuzzle.chord);
            UI.showFeedback('', false);
            document.getElementById('showAnswer').textContent = 'Show Answer';
            return;
        }

        // Show answer
        this.showingAnswer = true;
        document.getElementById('showAnswer').textContent = 'Hide Answer';

        const melodyNote = this.currentPuzzle.melodyNote;
        const melodyNoteIndex = melodyNote % 12;
        const isChordTone = MusicTheory.isChordTone(melodyNoteIndex, this.currentPuzzle.chordTones);
        const isScaleTone = MusicTheory.isNoteInScale(melodyNoteIndex, this.currentPuzzle.scale);

        // Generate all possible solutions
        const allSolutions = this.generateAllSolutions(melodyNote, isChordTone, isScaleTone);

        // If we don't have many solutions, use the default ones
        let solutionsToShow = allSolutions;
        if (allSolutions.length < 2) {
            solutionsToShow = [
                this.generateSolution(melodyNote, isChordTone, isScaleTone, 1),
                this.generateSolution(melodyNote, isChordTone, isScaleTone, 2)
            ];
        } else if (allSolutions.length > 6) {
            // Limit to 6 random solutions for space
            solutionsToShow = allSolutions.sort(() => Math.random() - 0.5).slice(0, 6);
        }

        // Show visual answers on staff
        NotationRenderer.renderAnswers(melodyNote, this.currentPuzzle.key, solutionsToShow);

        // Show formula in feedback
        let formula = "";
        if (isChordTone) {
            formula = "Valid formulas: 4CT or 3CT + 1ST";
        } else if (isScaleTone) {
            formula = "Valid formulas: 3CT + 1ST or 2CT + 2ST";
        } else {
            formula = "Valid formulas: 2CT + 1ST + [1NST] or 2CT + [2NST]";
        }

        if (allSolutions.length > 0) {
            formula += ` (${solutionsToShow.length} of ${allSolutions.length} solutions shown)`;
        } else {
            formula += " (2 example solutions shown)";
        }

        UI.showFeedback(formula, false, false);
    },

    generateSolution(melodyNote, isChordTone, isScaleTone, optionNumber) {
        const chordTones = this.currentPuzzle.chordTones;
        const scale = this.currentPuzzle.scale;

        // Get available chord tones in a reasonable range
        const availableChordTones = [];
        for (let midi = melodyNote - 12; midi <= melodyNote; midi++) {
            if (MusicTheory.isChordTone(midi % 12, chordTones) && midi !== melodyNote) {
                availableChordTones.push(midi);
            }
        }

        // Get available scale tones
        const availableScaleTones = [];
        for (let midi = melodyNote - 12; midi <= melodyNote; midi++) {
            if (MusicTheory.isNoteInScale(midi % 12, scale) &&
                !MusicTheory.isChordTone(midi % 12, chordTones) &&
                midi !== melodyNote) {
                availableScaleTones.push(midi);
            }
        }

        // Get available non-scale tones
        const availableNonScaleTones = [];
        for (let midi = melodyNote - 12; midi <= melodyNote; midi++) {
            if (!MusicTheory.isNoteInScale(midi % 12, scale) && midi !== melodyNote) {
                availableNonScaleTones.push(midi);
            }
        }

        let solution = [melodyNote];

        if (isChordTone) {
            if (optionNumber === 1) {
                // 4+0: All chord tones
                solution.push(...availableChordTones.slice(-3));
            } else {
                // 3+1: 3 chord + 1 scale
                solution.push(...availableChordTones.slice(-2));
                if (availableScaleTones.length > 0) {
                    solution.push(availableScaleTones[0]);
                }
            }
        } else if (isScaleTone) {
            if (optionNumber === 1) {
                // 3+1: 3 chord + melody
                solution.push(...availableChordTones.slice(-3));
            } else {
                // 2+2: 2 chord + 2 scale
                solution.push(...availableChordTones.slice(-2));
                if (availableScaleTones.length > 0) {
                    solution.push(availableScaleTones[0]);
                }
            }
        } else {
            if (optionNumber === 1) {
                // 2+1+[1]: 2 chord + 1 scale + melody
                solution.push(...availableChordTones.slice(-2));
                if (availableScaleTones.length > 0) {
                    solution.push(availableScaleTones[0]);
                }
            } else {
                // 2+[2]: 2 chord + 2 non-scale
                solution.push(...availableChordTones.slice(-2));
                if (availableNonScaleTones.length > 0) {
                    solution.push(availableNonScaleTones[0]);
                }
            }
        }

        // Ensure we have 4 notes
        while (solution.length < 4 && availableChordTones.length > 0) {
            const note = availableChordTones.pop();
            if (!solution.includes(note)) {
                solution.push(note);
            }
        }

        return solution;
    },

    generateAllSolutions(melodyNote, isChordTone, isScaleTone) {
        const chordTones = this.currentPuzzle.chordTones;
        const scale = this.currentPuzzle.scale;
        const solutions = [];

        // Get available notes in range
        const availableChordTones = [];
        const availableScaleTones = [];
        const availableNonScaleTones = [];

        for (let midi = melodyNote - 15; midi <= melodyNote; midi++) {
            if (midi === melodyNote) continue;

            if (MusicTheory.isChordTone(midi % 12, chordTones)) {
                availableChordTones.push(midi);
            } else if (MusicTheory.isNoteInScale(midi % 12, scale)) {
                availableScaleTones.push(midi);
            } else {
                availableNonScaleTones.push(midi);
            }
        }

        // Generate combinations based on melody type
        if (isChordTone) {
            // 4+0: All chord tones
            this.generateCombinations(availableChordTones, 3).forEach(combo => {
                solutions.push([melodyNote, ...combo]);
            });

            // 3+1: 3 chord + 1 scale
            this.generateCombinations(availableChordTones, 2).forEach(chordCombo => {
                availableScaleTones.forEach(scaleTone => {
                    solutions.push([melodyNote, ...chordCombo, scaleTone]);
                });
            });
        } else if (isScaleTone) {
            // 3+1: 3 chord + melody
            this.generateCombinations(availableChordTones, 3).forEach(combo => {
                solutions.push([melodyNote, ...combo]);
            });

            // 2+2: 2 chord + 2 scale
            this.generateCombinations(availableChordTones, 2).forEach(chordCombo => {
                this.generateCombinations(availableScaleTones, 1).forEach(scaleCombo => {
                    solutions.push([melodyNote, ...chordCombo, ...scaleCombo]);
                });
            });
        } else {
            // 2+1+[1]: 2 chord + 1 scale + melody
            this.generateCombinations(availableChordTones, 2).forEach(chordCombo => {
                this.generateCombinations(availableScaleTones, 1).forEach(scaleCombo => {
                    solutions.push([melodyNote, ...chordCombo, ...scaleCombo]);
                });
            });

            // 2+[2]: 2 chord + 2 non-scale
            this.generateCombinations(availableChordTones, 2).forEach(chordCombo => {
                this.generateCombinations(availableNonScaleTones, 1).forEach(nonScaleCombo => {
                    solutions.push([melodyNote, ...chordCombo, ...nonScaleCombo]);
                });
            });
        }

        // Filter out duplicates and invalid combinations
        return solutions.filter(sol => sol.length === 4 && new Set(sol).size === 4);
    },

    generateCombinations(array, size) {
        if (size > array.length) return [];
        if (size === 0) return [[]];
        if (size === 1) return array.map(item => [item]);

        const combinations = [];
        for (let i = 0; i <= array.length - size; i++) {
            const smallerCombinations = this.generateCombinations(array.slice(i + 1), size - 1);
            smallerCombinations.forEach(combo => {
                combinations.push([array[i], ...combo]);
            });
        }
        return combinations;
    },

    showProgressIndicator(duration = 2000) {
        const indicator = document.getElementById('progressIndicator');
        const circle = indicator.querySelector('.progress-circle');

        indicator.style.display = 'block';
        this.progressStartTime = Date.now();

        // Update progress more smoothly for faster durations
        const updateInterval = duration < 1000 ? 20 : 50;

        this.progressInterval = setInterval(() => {
            const elapsed = Date.now() - this.progressStartTime;
            const progress = Math.min(elapsed / duration, 1);
            const degrees = progress * 360;

            circle.style.background = `conic-gradient(#10b981 ${degrees}deg, #e5e7eb ${degrees}deg)`;

            if (progress >= 1) {
                clearInterval(this.progressInterval);
                this.progressInterval = null;
            }
        }, updateInterval);
    },

    hideProgressIndicator() {
        const indicator = document.getElementById('progressIndicator');
        const circle = indicator.querySelector('.progress-circle');

        indicator.style.display = 'none';
        circle.style.background = 'conic-gradient(#10b981 0deg, #e5e7eb 0deg)';

        if (this.progressInterval) {
            clearInterval(this.progressInterval);
            this.progressInterval = null;
        }

        this.progressStartTime = null;
    },

    updateDebug(playedNotes = []) {
        if (!this.currentPuzzle) return;

        const melodyNoteInfo = MusicTheory.midiToNote(this.currentPuzzle.melodyNote, this.currentPuzzle.key);

        let debugHtml = `<strong>Debug Info:</strong><br>`;
        debugHtml += `Key: ${this.currentPuzzle.key} Major<br>`;
        debugHtml += `Scale Notes: ${this.currentPuzzle.scale.map(n => MusicTheory.noteNames[n]).join(', ')}<br>`;
        debugHtml += `Chord: ${this.currentPuzzle.chord}<br>`;
        debugHtml += `Chord Tones: ${this.currentPuzzle.chordTones.map(n => MusicTheory.noteNames[n]).join(', ')}<br>`;
        debugHtml += `Melody Note: ${melodyNoteInfo.noteName}${melodyNoteInfo.octave} (MIDI ${this.currentPuzzle.melodyNote})<br>`;

        // Check melody note type
        const melodyNoteIndex = this.currentPuzzle.melodyNote % 12;
        const isChordTone = MusicTheory.isChordTone(melodyNoteIndex, this.currentPuzzle.chordTones);
        const isScaleTone = MusicTheory.isNoteInScale(melodyNoteIndex, this.currentPuzzle.scale);
        let melodyType = 'NST';
        let validOptions = '';
        if (isChordTone) {
            melodyType = 'CT';
            validOptions = '4CT OR 3CT + 1ST';
        } else if (isScaleTone) {
            melodyType = 'ST';
            validOptions = '3CT + 1ST OR 2CT + 2ST';
        } else {
            validOptions = '2CT + 1ST + [1NST] OR 2CT + [2NST]';
        }
        debugHtml += `Melody Type: ${melodyType}<br>`;
        debugHtml += `Valid Options: ${validOptions}<br>`;

        if (playedNotes.length > 0) {
            debugHtml += `<br>Played Notes (${playedNotes.length}): `;
            const sortedNotes = [...playedNotes].sort((a, b) => b - a); // High to low
            debugHtml += sortedNotes.map(n => {
                const noteInfo = MusicTheory.midiToNote(n, this.currentPuzzle.key);
                return `${noteInfo.noteName}${noteInfo.octave}`;
            }).join(', ');
            debugHtml += '<br>';

            if (playedNotes.length === 4) {
                const highest = Math.max(...playedNotes);
                if (highest !== this.currentPuzzle.melodyNote) {
                    const highestInfo = MusicTheory.midiToNote(highest, this.currentPuzzle.key);
                    debugHtml += `<span style="color: red;">Error: Highest played note is ${highestInfo.noteName}${highestInfo.octave}, not the melody!</span><br>`;
                } else {
                    // Analyze harmony notes
                    debugHtml += '<br><strong>Harmony Analysis:</strong><br>';
                    const harmonyNotes = playedNotes.filter(n => n !== this.currentPuzzle.melodyNote);
                    harmonyNotes.forEach(note => {
                        const noteInfo = MusicTheory.midiToNote(note, this.currentPuzzle.key);
                        const noteIndex = note % 12;
                        const isChord = MusicTheory.isChordTone(noteIndex, this.currentPuzzle.chordTones);
                        const isScale = MusicTheory.isNoteInScale(noteIndex, this.currentPuzzle.scale);

                        let type = 'Non-scale';
                        if (isChord) type = 'Chord tone';
                        else if (isScale) type = 'Scale tone';

                        debugHtml += `${noteInfo.noteName}${noteInfo.octave}: ${type}<br>`;
                    });
                }
            }
        }

        UI.updateDebugInfo(debugHtml);
    },

    setupSelectAllCheckbox(selectAllId, groupId) {
        const selectAll = document.getElementById(selectAllId);
        const checkboxes = document.querySelectorAll(`#${groupId} input[type="checkbox"]`);

        selectAll.addEventListener('change', () => {
            if (selectAll.checked) {
                // Check all
                checkboxes.forEach(cb => cb.checked = true);
            } else {
                // When unchecking all, leave the first one checked
                checkboxes.forEach((cb, index) => cb.checked = index === 0);
            }
        });

        checkboxes.forEach(cb => {
            cb.addEventListener('change', (e) => {
                const checkedCount = Array.from(checkboxes).filter(cb => cb.checked).length;

                // Prevent unchecking if it's the last checked item
                if (!e.target.checked && checkedCount === 0) {
                    e.target.checked = true;
                    return;
                }

                const allChecked = Array.from(checkboxes).every(cb => cb.checked);
                const someChecked = Array.from(checkboxes).some(cb => cb.checked);
                selectAll.checked = allChecked;
                selectAll.indeterminate = someChecked && !allChecked;
            });
        });
    }
};

// Initialize game when page loads
window.addEventListener('load', () => {
    Game.init();
});