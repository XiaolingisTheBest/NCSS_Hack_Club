#!/usr/bin/env node
'use strict';

/* Unit tests for the pure parts of code.js. Run: node test_code.js */

const assert = require('node:assert/strict');
const {
  noteToFreq,
  midiToName,
  INSTRUMENTS,
  MELODIC_KEYS,
  DRUM_PADS,
  DEMO_MELODY,
  DRUM_DEMO,
} = require('./code.js');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('  ok  ' + name);
  } catch (err) {
    console.error('  FAIL ' + name);
    throw err;
  }
}

console.log('code.js unit tests');

test('A4 (MIDI 69) is 440 Hz', () => {
  assert.equal(noteToFreq(69), 440);
});

test('A3 is 220 Hz and A5 is 880 Hz', () => {
  assert.equal(noteToFreq(57), 220);
  assert.equal(noteToFreq(81), 880);
});

test('C4 is ~261.63 Hz', () => {
  assert.ok(Math.abs(noteToFreq(60) - 261.6255653) < 0.001);
});

test('an octave doubles the frequency', () => {
  for (let midi = 21; midi <= 96; midi += 1) {
    const ratio = noteToFreq(midi + 12) / noteToFreq(midi);
    assert.ok(Math.abs(ratio - 2) < 1e-9, `ratio at ${midi} was ${ratio}`);
  }
});

test('all playable frequencies are finite and positive', () => {
  for (let midi = 21; midi <= 108; midi += 1) {
    const f = noteToFreq(midi);
    assert.ok(Number.isFinite(f) && f > 0, `bad frequency at ${midi}`);
  }
});

test('MIDI note names are correct', () => {
  assert.equal(midiToName(60), 'C4');
  assert.equal(midiToName(61), 'C#4');
  assert.equal(midiToName(69), 'A4');
  assert.equal(midiToName(72), 'C5');
  assert.equal(midiToName(0), 'C-1');
});

test('there are exactly five instruments', () => {
  assert.deepEqual(Object.keys(INSTRUMENTS).sort(), [
    'bass', 'drums', 'guitar', 'piano', 'synth',
  ]);
});

test('every instrument has a name, description, and valid type', () => {
  for (const [id, inst] of Object.entries(INSTRUMENTS)) {
    assert.ok(inst.name && inst.desc, id + ' missing metadata');
    assert.ok(['melodic', 'drums'].includes(inst.type), id + ' has bad type');
  }
});

test('the keyboard covers one octave C4–C5', () => {
  assert.equal(MELODIC_KEYS.length, 13);
  assert.equal(MELODIC_KEYS[0].midi, 60);
  assert.equal(MELODIC_KEYS.at(-1).midi, 72);
  assert.equal(new Set(MELODIC_KEYS.map((k) => k.code)).size, 13);
  assert.equal(MELODIC_KEYS.filter((k) => k.black).length, 5);
});

test('drum pads are six unique pads', () => {
  assert.equal(DRUM_PADS.length, 6);
  assert.equal(new Set(DRUM_PADS.map((p) => p.code)).size, 6);
  assert.equal(new Set(DRUM_PADS.map((p) => p.type)).size, 6);
});

test('demo melody only uses valid MIDI notes', () => {
  assert.ok(DEMO_MELODY.length > 0);
  for (const midi of DEMO_MELODY) {
    assert.ok(Number.isInteger(midi) && midi >= 0 && midi <= 127);
  }
});

test('drum demo only uses real pads and non-negative times', () => {
  const types = new Set(DRUM_PADS.map((p) => p.type));
  for (const step of DRUM_DEMO) {
    assert.ok(types.has(step.pad), 'unknown pad ' + step.pad);
    assert.ok(step.at >= 0);
  }
});

console.log('\nAll ' + passed + ' tests passed.');
