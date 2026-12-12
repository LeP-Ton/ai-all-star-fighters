'use strict';

// 用音频时钟预排短小乐句，渲染掉帧时也保持节奏。
class Soundtrack {
  constructor(settings) {
    this.settings = settings;
    this.fighting = false;
    this.beat = 0;
  }

  unlock() {
    if (!window.AudioContext) return;
    if (!this.ctx) {
      const ctx = this.ctx = new AudioContext();
      const limiter = ctx.createDynamicsCompressor();
      limiter.connect(ctx.destination);
      for (const name of ['music', 'sfx']) {
        this[name] = ctx.createGain();
        this[name].connect(limiter);
      }
      this.buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const a = this.buffer.getChannelData(0);
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
      this.volume();
      this.next = ctx.currentTime + .06;
      this.timer = setInterval(() => this.schedule(), 80);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  volume() {
    if (!this.ctx) return;
    for (const bus of ['music', 'sfx']) {
      const value = this.settings.sound && !document.hidden ? this.settings[bus] / 100 : 0;
      this[bus].gain.setTargetAtTime(value, this.ctx.currentTime, .035);
    }
  }

  tone(freq, length, gain, wave = 'sine', end = freq, when = this.ctx.currentTime, bus = this.sfx) {
    const c = this.ctx, envelope = c.createGain();
    let source;
    if (wave === 'noise') {
      source = c.createBufferSource();
      source.buffer = this.buffer;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq, when);
      filter.frequency.exponentialRampToValueAtTime(end, when + length);
      source.connect(filter).connect(envelope);
    } else {
      source = c.createOscillator();
      source.type = wave;
      source.frequency.setValueAtTime(freq, when);
      source.frequency.exponentialRampToValueAtTime(end, when + length);
      source.connect(envelope);
    }
    envelope.gain.setValueAtTime(0, when);
    envelope.gain.linearRampToValueAtTime(gain, when + Math.min(length / 4, .012));
    envelope.gain.exponentialRampToValueAtTime(.0001, when + length);
    envelope.connect(bus);
    source.start(when);
    source.stop(when + length + .02);
    source.onended = () => { source.disconnect(); envelope.disconnect(); };
  }

  schedule() {
    const now = this.ctx.currentTime;
    if (this.next < now) this.next = now + .01;
    const fast = this.fighting;
    while (this.next < now + .24) {
      const i = this.beat++ % 128, j = i % 16;
      const at = this.next;
      this.next += 60 / (fast ? 136 : 97) / 4;
      if (document.hidden || !this.settings.sound || !this.settings.music) continue;
      const chord = [
        [50, 57, 62, 65, 69, 76], [46, 53, 58, 62, 65, 72],
        [53, 60, 65, 69, 72, 76], [48, 55, 60, 64, 67, 74],
        [50, 57, 62, 65, 69, 76], [46, 53, 58, 62, 65, 72],
        [43, 50, 55, 58, 62, 69], [45, 52, 57, 61, 64, 70]
      ][i >> 4];
      const hz = n => 440 * 2 ** ((n - 69) / 12);
      const note = (n, length, volume, type = 'sine', delay = 0) =>
        this.tone(hz(n), length, volume, type, hz(n), at + delay, this.music);
      if (!(j % 8)) {
        for (const n of chord.slice(1, 5)) note(n, 2.4, .054);
      }
      if (j % (fast ? 2 : 4) === 0) note(chord[0] - 12, fast ? .26 : 1.24, fast ? .21 : .15, 'triangle');
      if (!(j % 2) || (fast && j % 4 === 3)) {
        const pitch = chord[[2, 3, 4, 1, 5, 4, 3, 4][j >> 1]] + (i >= 64 ? 12 : 0);
        note(pitch, .58, .103, 'triangle');
        note(pitch + 12, .9, .02, 'sine', .19);
      }
      if (fast) {
        if (!(j % 4)) this.tone(140, .28, .32, 'sine', 38, at, this.music);
        if (j % 8 === 4) this.tone(1800, .17, .2, 'noise', 750, at, this.music);
        if (j % 4 === 2) this.tone(11000, .085, .1, 'noise', 6600, at, this.music);
      }
    }
  }

  play(type, heavy = false) {
    if (!this.ctx || !this.settings.sound) return;
    const riff = (notes, speed = .065, gain = .16) =>
      notes.forEach((f, i) => this.tone(f, .46, gain, 'triangle', f, this.ctx.currentTime + speed * i));
    switch (type) {
      case 'ui': riff([587, 880], .039, .11); break;
      case 'select': riff([523, 659, 988], .046); this.tone(900, .14, .19, 'noise', 5000); break;
      case 'round': riff([294, 440, 587], .12, .23); break;
      case 'fight': this.tone(260, .56, .61, 'triangle', 39); riff([587, 880, 1174], .065, .24); break;
      case 'swing': this.tone(520, .19, .29, 'noise', 3400); break;
      case 'dash': case 'jump': this.tone(1730, .32, .32, 'noise', 270); break;
      case 'land': this.tone(330, .18, .28, 'noise', 145); break;
      case 'hit':
        this.tone(heavy ? 142 : 210, heavy ? .4 : .21, .78, 'sine', 36);
        this.tone(heavy ? 3700 : 2300, .23, .62, 'noise', 210);
        this.tone(310 + Math.random() * 75, .1, .28, 'triangle', 66); break;
      case 'block': case 'parry': riff([1050, 1560, 2093], .02, .15); this.tone(1850, .13, .48, 'noise', 530); break;
      case 'skill': this.tone(245, .32, .14, 'triangle', 1245); break;
      case 'cast': this.tone(1620, .37, .38, 'noise', 230); this.tone(940, .23, .13, 'sine', 175); break;
      case 'ult': this.tone(58, .85, .48, 'triangle', 440); riff([392, 587, 784, 988, 1174, 1568]); break;
      case 'ko': this.tone(186, 1.1, .75, 'triangle', 28); this.tone(3400, .78, .37, 'noise', 130); break;
      case 'win': riff([392, 494, 587, 784, 988, 1174, 1568], .11, .24); break;
    }
  }
}
