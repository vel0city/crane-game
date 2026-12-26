/**
 * Carols from the public domain, typed in by hand and arranged for this game.
 *
 * melody: "note:beats" separated by spaces, with | between bars (ignored).
 * chords: one entry per bar, or "A/B" to change halfway through the bar.
 */
export const TUNES = [
  {
    name: 'Jingle Bells',
    credit: 'James Lord Pierpont, 1857',
    bpm: 176,
    beatsPerBar: 4,
    melody: `
      D4:1 B4:1 A4:1 G4:1 | D4:3 D4:.5 D4:.5 | D4:1 B4:1 A4:1 G4:1 | E4:4 |
      E4:1 C5:1 B4:1 A4:1 | F#4:4 | D5:1 D5:1 C5:1 A4:1 | B4:4 |
      D4:1 B4:1 A4:1 G4:1 | D4:4 | D4:1 B4:1 A4:1 G4:1 | E4:3 E4:1 |
      E4:1 C5:1 B4:1 A4:1 | D5:1 D5:1 D5:1 D5:1 | E5:1 D5:1 C5:1 A4:1 | G4:2 D5:2 |
      B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:.5 | B4:4 |
      C5:1 C5:1 C5:1.5 C5:.5 | C5:1 B4:1 B4:1 B4:.5 B4:.5 | B4:1 A4:1 A4:1 B4:1 | A4:2 D5:2 |
      B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:.5 | B4:4 |
      C5:1 C5:1 C5:1.5 C5:.5 | C5:1 B4:1 B4:1 B4:.5 B4:.5 | D5:1 D5:1 C5:1 A4:1 | G4:4`,
    chords: `G G G C  Am D D7 G  G G G C  Am D D7 G
             G G G G  C G A7 D7  G G G G  C G D7 G`,
  },
  {
    name: 'Deck the Halls',
    credit: 'Traditional Welsh melody, 16th century',
    bpm: 150,
    beatsPerBar: 4,
    melody: `
      C5:1.5 Bb4:.5 A4:1 G4:1 | F4:1 G4:1 A4:1 F4:1 | G4:.5 A4:.5 Bb4:.5 G4:.5 A4:1.5 G4:.5 | F4:1 E4:1 F4:2 |
      C5:1.5 Bb4:.5 A4:1 G4:1 | F4:1 G4:1 A4:1 F4:1 | G4:.5 A4:.5 Bb4:.5 G4:.5 A4:1.5 G4:.5 | F4:1 E4:1 F4:2 |
      G4:1.5 A4:.5 Bb4:1 G4:1 | A4:1.5 Bb4:.5 C5:1 G4:1 | A4:.5 B4:.5 C5:1 D5:.5 E5:.5 F5:1 | E5:1 D5:1 C5:2 |
      C5:1.5 Bb4:.5 A4:1 G4:1 | F4:1 G4:1 A4:1 F4:1 | D5:.5 D5:.5 D5:.5 D5:.5 C5:1.5 Bb4:.5 | A4:1 G4:1 F4:2`,
    chords: 'F F C7/F C7/F  F F C7/F C7/F  C7 F F/G G7/C  F F Bb/F C7/F',
  },
  {
    name: 'We Wish You a Merry Christmas',
    credit: 'Traditional English carol',
    bpm: 168,
    beatsPerBar: 3,
    pickup: 1,
    melody: `
      D4:1 | G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 | E4:1 E4:1 E4:1 | A4:1 A4:.5 B4:.5 A4:.5 G4:.5 | F#4:1 D4:1 D4:1 |
      B4:1 B4:.5 C5:.5 B4:.5 A4:.5 | G4:1 E4:1 D4:.5 D4:.5 | E4:1 A4:1 F#4:1 | G4:2 D4:1 |
      G4:1 G4:1 G4:1 | F#4:2 F#4:1 | G4:1 F#4:1 E4:1 | D4:2 A4:1 |
      B4:1 A4:1 G4:1 | D5:1 D4:1 D4:.5 D4:.5 | E4:1 A4:1 F#4:1 | G4:3`,
    chords: 'G C A7 D  B7 Em D7 G  G D A7 D  G G D7 G',
  },
];

const SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function noteToMidi(note) {
  const [, letter, accidental, octave] = /^([A-G])([#b]?)(\d)$/.exec(note);
  return SEMITONE[letter] + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0) + (Number(octave) + 1) * 12;
}

function chordToMidi(name) {
  const [, root, quality] = /^([A-G][#b]?)(m?7?)$/.exec(name);
  const base = noteToMidi(`${root}3`);
  const third = quality.startsWith('m') ? 3 : 4;
  return { root: base, tones: [base, base + third, base + 7, ...(quality.endsWith('7') ? [base + 10] : [])] };
}

/** Turns a tune into a flat, time-ordered list of events, measured in beats. */
export function compileTune(tune) {
  const events = [];
  let beat = 0;
  for (const token of tune.melody.split(/[\s|]+/).filter(Boolean)) {
    const [note, beats] = token.split(':');
    events.push({ beat, type: 'melody', midi: noteToMidi(note) + 12, beats: Number(beats) });
    beat += Number(beats);
  }
  const length = beat;

  const pickup = tune.pickup ?? 0;
  tune.chords.split(/\s+/).filter(Boolean).forEach((bar, index) => {
    const names = bar.split('/');
    for (let b = 0; b < tune.beatsPerBar; b++) {
      const at = pickup + index * tune.beatsPerBar + b;
      const chord = chordToMidi(names[Math.floor((b / tune.beatsPerBar) * names.length)]);
      const strong = b === 0 || (tune.beatsPerBar === 4 && b === 2);
      if (strong) events.push({ beat: at, type: 'bass', midi: chord.root - 12, beats: 1.6 });
      else events.push({ beat: at, type: 'chord', midi: chord.tones, beats: 0.7 });
      events.push({ beat: at, type: 'sleigh', strong });
      events.push({ beat: at + 0.5, type: 'sleigh', strong: false });
    }
  });
  events.sort((a, b) => a.beat - b.beat);
  return { events, length };
}
