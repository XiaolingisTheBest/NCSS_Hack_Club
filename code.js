'use strict';

/* ==========================================================================
   SoundLab — five instruments, synthesized with the Web Audio API.
   Pure helpers are exported for Node tests; DOM code only runs in a browser.
   ========================================================================== */

const A4 = 440;
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const INSTRUMENTS = {
  piano: {
    name: 'Piano',
    type: 'melodic',
    desc: 'Additive partials with a fast attack and long decay.',
  },
  drums: {
    name: 'Drums',
    type: 'drums',
    desc: 'Synthesized kick, snare, hats, tom, and clap from noise and sine sweeps.',
  },
  bass: {
    name: 'Bass',
    type: 'melodic',
    desc: 'Sawtooth plus a sine sub, filtered down as the note decays.',
  },
  guitar: {
    name: 'Guitar',
    type: 'melodic',
    desc: 'Karplus–Strong plucked string: noise through a tuned delay line.',
  },
  synth: {
    name: 'Synth',
    type: 'melodic',
    desc: 'Two detuned saws with a filter sweep and a little vibrato.',
  },
};

/* One octave, C4–C5, in the familiar computer-keyboard layout. */
const MELODIC_KEYS = [
  { code: 'KeyA', key: 'a', midi: 60, label: 'C', black: false },
  { code: 'KeyW', key: 'w', midi: 61, label: 'C#', black: true },
  { code: 'KeyS', key: 's', midi: 62, label: 'D', black: false },
  { code: 'KeyE', key: 'e', midi: 63, label: 'D#', black: true },
  { code: 'KeyD', key: 'd', midi: 64, label: 'E', black: false },
  { code: 'KeyF', key: 'f', midi: 65, label: 'F', black: false },
  { code: 'KeyT', key: 't', midi: 66, label: 'F#', black: true },
  { code: 'KeyG', key: 'g', midi: 67, label: 'G', black: false },
  { code: 'KeyY', key: 'y', midi: 68, label: 'G#', black: true },
  { code: 'KeyH', key: 'h', midi: 69, label: 'A', black: false },
  { code: 'KeyU', key: 'u', midi: 70, label: 'A#', black: true },
  { code: 'KeyJ', key: 'j', midi: 71, label: 'B', black: false },
  { code: 'KeyK', key: 'k', midi: 72, label: 'C', black: false },
];

const DRUM_PADS = [
  { code: 'KeyZ', key: 'z', label: 'Kick', type: 'kick' },
  { code: 'KeyX', key: 'x', label: 'Snare', type: 'snare' },
  { code: 'KeyC', key: 'c', label: 'Hi-hat', type: 'hihat' },
  { code: 'KeyV', key: 'v', label: 'Open hat', type: 'openhat' },
  { code: 'KeyB', key: 'b', label: 'Tom', type: 'tom' },
  { code: 'KeyN', key: 'n', label: 'Clap', type: 'clap' },
];

/* First phrase of “Ode to Joy” (Beethoven, public domain), as MIDI notes. */
const DEMO_MELODY = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62];

const DRUM_DEMO = [
  { at: 0.0, pad: 'kick' },
  { at: 0.5, pad: 'kick' },
  { at: 0.25, pad: 'snare' },
  { at: 0.75, pad: 'snare' },
  { at: 0.0, pad: 'hihat' },
  { at: 0.25, pad: 'hihat' },
  { at: 0.5, pad: 'hihat' },
  { at: 0.75, pad: 'hihat' },
  { at: 1.0, pad: 'openhat' },
  { at: 0.5, pad: 'tom' },
  { at: 1.5, pad: 'clap' },
  { at: 1.75, pad: 'kick' },
];

function noteToFreq(midi) {
  return A4 * Math.pow(2, (midi - 69) / 12);
}

function midiToName(midi) {
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return name + octave;
}

if (typeof document !== 'undefined') {
  initApp();
}

/* ==========================================================================
   Browser application
   ========================================================================== */

function initApp() {
  const state = { instrument: 'piano', octave: 0, volume: 0.7 };
  let audio = null;

  const tabsEl = document.getElementById('instrumentTabs');
  const keysEl = document.getElementById('stageKeys');
  const padsEl = document.getElementById('stagePads');
  const nameEl = document.getElementById('instrumentName');
  const descEl = document.getElementById('instrumentDesc');
  const nowEl = document.getElementById('nowPlaying');
  const freqEl = document.getElementById('freqReadout');
  const hintEl = document.getElementById('playHint');
  const panelEl = document.getElementById('stagePanel');
  const volumeEl = document.getElementById('volume');
  const octaveEl = document.getElementById('octaveValue');
  const statusEl = document.getElementById('audioStatus');
  const statusTextEl = document.getElementById('audioStatusText');
  const scopeEl = document.getElementById('scope');

  /* ---- audio graph ------------------------------------------------------ */

  function ensureAudio() {
    if (audio) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return audio;
    }

    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) {
      statusTextEl.textContent = 'Web Audio is not supported here';
      return null;
    }

    const ctx = new Ctor();
    const master = ctx.createGain();
    master.gain.value = state.volume * state.volume;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 22;
    comp.ratio.value = 6;
    master.connect(comp);
    comp.connect(ctx.destination);

    const reverb = ctx.createConvolver();
    reverb.buffer = buildImpulse(ctx, 1.5, 2.6);
    const wet = ctx.createGain();
    wet.gain.value = 0.16;
    reverb.connect(wet);
    wet.connect(comp);

    audio = { ctx, master, reverb, noise: buildNoise(ctx, 2) };
    startScope(audio);

    statusEl.classList.add('is-live');
    statusTextEl.textContent = 'Audio on · Web Audio API';
    return audio;
  }

  function buildImpulse(ctx, seconds, decay) {
    const rate = ctx.sampleRate;
    const len = Math.max(1, Math.floor(rate * seconds));
    const buffer = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < len; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buffer;
  }

  function buildNoise(ctx, seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function buildPluck(ctx, freq, seconds) {
    const rate = ctx.sampleRate;
    const period = Math.max(2, Math.round(rate / freq));
    const len = Math.max(period + 2, Math.floor(rate * seconds));
    const buffer = ctx.createBuffer(1, len, rate);
    const out = buffer.getChannelData(0);
    const ring = new Float32Array(period);
    for (let i = 0; i < period; i += 1) ring[i] = Math.random() * 2 - 1;

    let idx = 0;
    for (let i = 0; i < len; i += 1) {
      const next = (idx + 1) % period;
      const sample = ring[idx];
      out[i] = sample;
      ring[idx] = (sample + ring[next]) * 0.5 * 0.996;
      idx = next;
    }
    return buffer;
  }

  /* ---- voices ----------------------------------------------------------- */

  function route(node, a, wet = false) {
    node.connect(a.master);
    if (wet) node.connect(a.reverb);
  }

  function voicePiano(a, freq, t) {
    const dur = 1.8;
    const amp = a.ctx.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(0.85, t + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const filter = a.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(4600, t);
    filter.frequency.exponentialRampToValueAtTime(1200, t + dur);
    amp.connect(filter);
    route(filter, a, true);

    [
      [1, 'triangle', 1],
      [2, 'sine', 0.4],
      [3, 'sine', 0.14],
    ].forEach(([mult, type, level]) => {
      const osc = a.ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq * mult;
      const g = a.ctx.createGain();
      g.gain.value = level;
      osc.connect(g);
      g.connect(amp);
      osc.start(t);
      osc.stop(t + dur + 0.1);
    });
  }

  function voiceBass(a, freq, t) {
    const dur = 0.95;
    const amp = a.ctx.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(0.8, t + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.35, t + 0.25);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const filter = a.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 6;
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(180, t + dur);
    amp.connect(filter);
    route(filter, a, true);

    const saw = a.ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.value = freq;
    saw.connect(amp);
    saw.start(t);
    saw.stop(t + dur + 0.05);

    const sub = a.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = freq / 2;
    const subGain = a.ctx.createGain();
    subGain.gain.value = 0.6;
    sub.connect(subGain);
    subGain.connect(amp);
    sub.start(t);
    sub.stop(t + dur + 0.05);
  }

  function voiceGuitar(a, freq, t) {
    const dur = 2.2;
    const src = a.ctx.createBufferSource();
    src.buffer = buildPluck(a.ctx, freq, dur);

    const amp = a.ctx.createGain();
    amp.gain.setValueAtTime(0.9, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(amp);
    route(amp, a, true);

    src.start(t);
    src.stop(t + dur + 0.05);
  }

  function voiceSynth(a, freq, t) {
    const dur = 0.9;
    const amp = a.ctx.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.18, t + 0.3);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const filter = a.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 8;
    filter.frequency.setValueAtTime(600, t);
    filter.frequency.exponentialRampToValueAtTime(3400, t + 0.12);
    filter.frequency.exponentialRampToValueAtTime(700, t + dur);
    amp.connect(filter);
    route(filter, a, true);

    const oscs = [0, -9].map((detune) => {
      const osc = a.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = detune;
      osc.connect(amp);
      osc.start(t);
      osc.stop(t + dur + 0.05);
      return osc;
    });

    const lfo = a.ctx.createOscillator();
    lfo.frequency.value = 5.5;
    const lfoGain = a.ctx.createGain();
    lfoGain.gain.value = 6;
    lfo.connect(lfoGain);
    oscs.forEach((osc) => lfoGain.connect(osc.detune));
    lfo.start(t);
    lfo.stop(t + dur);
  }

  function playDrum(type, when) {
    const t = when;
    const a = audio;
    switch (type) {
      case 'kick': {
        const osc = a.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, t);
        osc.frequency.exponentialRampToValueAtTime(45, t + 0.35);
        const g = a.ctx.createGain();
        g.gain.setValueAtTime(1, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
        osc.connect(g);
        route(g, a);
        osc.start(t);
        osc.stop(t + 0.42);
        break;
      }
      case 'snare': {
        const g = noiseVoice(a, t, 0.22, 'highpass', 1400);
        g.gain.setValueAtTime(0.7, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

        const osc = a.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = 180;
        const tone = a.ctx.createGain();
        tone.gain.setValueAtTime(0.35, t);
        tone.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(tone);
        route(tone, a);
        osc.start(t);
        osc.stop(t + 0.14);
        break;
      }
      case 'hihat':
      case 'openhat': {
        const dur = type === 'hihat' ? 0.07 : 0.42;
        const g = noiseVoice(a, t, dur, 'highpass', 7200);
        g.gain.setValueAtTime(0.45, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        break;
      }
      case 'tom': {
        const osc = a.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, t);
        osc.frequency.exponentialRampToValueAtTime(70, t + 0.4);
        const g = a.ctx.createGain();
        g.gain.setValueAtTime(0.85, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.connect(g);
        route(g, a, true);
        osc.start(t);
        osc.stop(t + 0.47);
        break;
      }
      case 'clap': {
        [0, 0.012, 0.024].forEach((offset) => {
          const g = noiseVoice(a, t + offset, 0.12, 'bandpass', 1600);
          g.gain.setValueAtTime(0.5, t + offset);
          g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.1);
        });
        break;
      }
      default:
        break;
    }
  }

  function noiseVoice(a, t, dur, filterType, freq) {
    const src = a.ctx.createBufferSource();
    src.buffer = a.noise;
    const filter = a.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    const g = a.ctx.createGain();
    g.gain.value = 0.4;
    src.connect(filter);
    filter.connect(g);
    route(g, a, true);
    src.start(t);
    src.stop(t + dur + 0.05);
    return g;
  }

  /* ---- triggering ------------------------------------------------------- */

  function applyOctave(midi) {
    return midi + state.octave * 12;
  }

  function triggerMidi(midi) {
    const a = ensureAudio();
    if (!a) return;
    const shifted = applyOctave(midi);
    const freq = noteToFreq(shifted);
    const t = a.ctx.currentTime;
    if (state.instrument === 'piano') voicePiano(a, freq, t);
    else if (state.instrument === 'bass') voiceBass(a, freq, t);
    else if (state.instrument === 'guitar') voiceGuitar(a, freq, t);
    else if (state.instrument === 'synth') voiceSynth(a, freq, t);
    updateReadout(midiToName(shifted), freq);
  }

  function scheduleMidi(midi, when) {
    if (!audio) return;
    const shifted = applyOctave(midi);
    const freq = noteToFreq(shifted);
    if (state.instrument === 'piano') voicePiano(audio, freq, when);
    else if (state.instrument === 'bass') voiceBass(audio, freq, when);
    else if (state.instrument === 'guitar') voiceGuitar(audio, freq, when);
    else if (state.instrument === 'synth') voiceSynth(audio, freq, when);
  }

  function triggerDrum(type, label) {
    const a = ensureAudio();
    if (!a) return;
    playDrum(type, a.ctx.currentTime);
    updateReadout(label, null);
  }

  function updateReadout(name, freq) {
    nowEl.textContent = name;
    freqEl.textContent = freq ? freq.toFixed(1) + ' Hz' : '';
  }

  function flash(el) {
    if (!el) return;
    el.classList.add('active');
    window.setTimeout(() => el.classList.remove('active'), 140);
  }

  /* ---- rendering -------------------------------------------------------- */

  Object.keys(INSTRUMENTS).forEach((id, index) => {
    const inst = INSTRUMENTS[id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tab';
    btn.id = 'tab-' + id;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', id === state.instrument ? 'true' : 'false');
    btn.setAttribute('aria-controls', 'stagePanel');

    const label = document.createElement('span');
    label.className = 'tab-name';
    label.textContent = inst.name;

    const key = document.createElement('span');
    key.className = 'tab-key';
    key.textContent = String(index + 1);

    btn.append(label, key);
    btn.addEventListener('click', () => selectInstrument(id));
    tabsEl.appendChild(btn);
  });

  function selectInstrument(id) {
    state.instrument = id;
    const inst = INSTRUMENTS[id];

    tabsEl.querySelectorAll('.tab').forEach((tab) => {
      tab.setAttribute('aria-selected', tab.id === 'tab-' + id ? 'true' : 'false');
    });
    panelEl.setAttribute('aria-labelledby', 'tab-' + id);

    nameEl.textContent = inst.name;
    descEl.textContent = inst.desc;

    const isDrums = inst.type === 'drums';
    keysEl.hidden = isDrums;
    padsEl.hidden = !isDrums;

    if (isDrums) {
      renderPads();
      hintEl.textContent = 'Play with your keyboard: Z X C V B N';
    } else {
      renderKeys();
      hintEl.textContent = 'Play with your keyboard: A W S E D F T G Y H U J K';
    }
    updateReadout('Ready', null);
  }

  function renderKeys() {
    keysEl.innerHTML = '';
    MELODIC_KEYS.forEach((k) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'key' + (k.black ? ' black' : '');
      btn.dataset.midi = String(k.midi);
      btn.setAttribute('aria-label', k.label + ' — press ' + k.key.toUpperCase());

      const note = document.createElement('span');
      note.className = 'key-note';
      note.textContent = k.label;

      const hint = document.createElement('span');
      hint.className = 'key-hint';
      hint.textContent = k.key.toUpperCase();

      btn.append(note, hint);
      btn.addEventListener('click', () => {
        triggerMidi(k.midi);
        flash(btn);
      });
      keysEl.appendChild(btn);
    });
  }

  function renderPads() {
    if (padsEl.childElementCount) return;
    DRUM_PADS.forEach((pad) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pad';
      btn.dataset.pad = pad.type;
      btn.setAttribute('aria-label', pad.label + ' — press ' + pad.key.toUpperCase());

      const label = document.createElement('span');
      label.className = 'pad-label';
      label.textContent = pad.label;

      const key = document.createElement('span');
      key.className = 'pad-key';
      key.textContent = pad.key.toUpperCase();

      btn.append(label, key);
      btn.addEventListener('click', () => {
        triggerDrum(pad.type, pad.label);
        flash(btn);
      });
      padsEl.appendChild(btn);
    });
  }

  /* ---- keyboard input --------------------------------------------------- */

  document.addEventListener('keydown', (event) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;

    if (state.instrument === 'drums') {
      const pad = DRUM_PADS.find((p) => p.code === event.code);
      if (!pad) return;
      event.preventDefault();
      triggerDrum(pad.type, pad.label);
      flash(padsEl.querySelector('[data-pad="' + pad.type + '"]'));
      return;
    }

    const key = MELODIC_KEYS.find((k) => k.code === event.code);
    if (!key) return;
    event.preventDefault();
    triggerMidi(key.midi);
    flash(keysEl.querySelector('[data-midi="' + key.midi + '"]'));
  });

  /* ---- controls --------------------------------------------------------- */

  volumeEl.addEventListener('input', () => {
    state.volume = Number(volumeEl.value) / 100;
    if (audio) {
      audio.master.gain.setTargetAtTime(
        state.volume * state.volume,
        audio.ctx.currentTime,
        0.02
      );
    }
  });

  function setOctave(next) {
    state.octave = Math.max(-2, Math.min(2, next));
    octaveEl.textContent = state.octave > 0 ? '+' + state.octave : String(state.octave);
  }

  document.getElementById('octaveDown').addEventListener('click', () => setOctave(state.octave - 1));
  document.getElementById('octaveUp').addEventListener('click', () => setOctave(state.octave + 1));

  document.getElementById('demoBtn').addEventListener('click', () => {
    const a = ensureAudio();
    if (!a) return;

    if (state.instrument === 'drums') {
      const start = a.ctx.currentTime + 0.12;
      const beat = 0.34;
      DRUM_DEMO.forEach((step) => {
        playDrum(step.pad, start + step.at * beat);
      });
      updateReadout('Drum demo', null);
      return;
    }

    const start = a.ctx.currentTime + 0.16;
    const step = 0.3;
    DEMO_MELODY.forEach((midi, index) => {
      scheduleMidi(midi, start + index * step);
      window.setTimeout(() => {
        updateReadout(midiToName(applyOctave(midi)), noteToFreq(applyOctave(midi)));
        flash(keysEl.querySelector('[data-midi="' + midi + '"]'));
      }, index * step * 1000);
    });
  });

  /* ---- oscilloscope ----------------------------------------------------- */

  function startScope(a) {
    const ctx2d = scopeEl.getContext('2d');
    if (!ctx2d) return;

    const analyser = a.ctx.createAnalyser();
    analyser.fftSize = 2048;
    a.master.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);

    function draw() {
      window.requestAnimationFrame(draw);
      analyser.getByteTimeDomainData(data);
      const w = scopeEl.width;
      const h = scopeEl.height;
      ctx2d.clearRect(0, 0, w, h);

      ctx2d.strokeStyle = 'rgba(110, 247, 193, 0.18)';
      ctx2d.lineWidth = 1;
      ctx2d.beginPath();
      ctx2d.moveTo(0, h / 2);
      ctx2d.lineTo(w, h / 2);
      ctx2d.stroke();

      ctx2d.strokeStyle = '#6ef7c1';
      ctx2d.lineWidth = 2;
      ctx2d.beginPath();
      const stepX = w / data.length;
      for (let i = 0; i < data.length; i += 1) {
        const x = i * stepX;
        const y = ((data[i] - 128) / 128) * (h / 2) + h / 2;
        if (i === 0) ctx2d.moveTo(x, y);
        else ctx2d.lineTo(x, y);
      }
      ctx2d.stroke();
    }

    draw();
  }

  /* ---- boot ------------------------------------------------------------- */

  selectInstrument('piano');
  setOctave(0);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    noteToFreq,
    midiToName,
    INSTRUMENTS,
    MELODIC_KEYS,
    DRUM_PADS,
    DEMO_MELODY,
    DRUM_DEMO,
  };
}
