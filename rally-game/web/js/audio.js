// Pacenote Rally — synthesised sound: engine, gravel, skids, impacts, beeps.
var PR = typeof PR !== 'undefined' ? PR : {};
(function (G) {
  'use strict';
  const clamp = G.clamp;

  class Audio {
    constructor() { this.ctx = null; this.on = true; this.popT = 0; this.lastThr = 0; this.snd = { pitch: 1, sub: 0.5, pops: 1, turbo: 0 }; }

    // engine character of the selected car (cars.js: sound)
    setCar(snd) {
      this.snd = Object.assign({ pitch: 1, sub: 0.5, pops: 1, turbo: 0 }, snd || {});
      if (this.ctx) this.g3.gain.setTargetAtTime(this.snd.sub, this.ctx.currentTime, 0.05);
    }

    // must be called from a user gesture
    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); } catch (e) { this.ctx = null; return; }
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = this.on ? 0.9 : 0;
      const comp = c.createDynamicsCompressor();
      this.master.connect(comp); comp.connect(c.destination);

      // engine: two detuned saws + a sub square through a soft clipper and low-pass
      this.eGain = c.createGain(); this.eGain.gain.value = 0;
      this.eFilter = c.createBiquadFilter(); this.eFilter.type = 'lowpass'; this.eFilter.Q.value = 2.5;
      const shaper = c.createWaveShaper();
      const curve = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; curve[i] = Math.tanh(x * 2.2); }
      shaper.curve = curve;
      this.o1 = c.createOscillator(); this.o1.type = 'sawtooth';
      this.o2 = c.createOscillator(); this.o2.type = 'sawtooth'; this.o2.detune.value = 14;
      this.o3 = c.createOscillator(); this.o3.type = 'square';
      const g3 = c.createGain(); g3.gain.value = this.snd.sub;
      this.g3 = g3;
      const mix = c.createGain(); mix.gain.value = 0.35;
      this.o1.connect(mix); this.o2.connect(mix); this.o3.connect(g3); g3.connect(mix);
      mix.connect(shaper); shaper.connect(this.eFilter); this.eFilter.connect(this.eGain); this.eGain.connect(this.master);
      for (const o of [this.o1, this.o2, this.o3]) { o.frequency.value = 40; o.start(); }
      // turbo whistle
      this.tOsc = c.createOscillator(); this.tOsc.type = 'sine'; this.tOsc.frequency.value = 2400;
      this.tGain = c.createGain(); this.tGain.gain.value = 0;
      this.tOsc.connect(this.tGain); this.tGain.connect(this.master); this.tOsc.start();

      // shared noise
      const len = c.sampleRate * 2;
      this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      let b = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = 0.97 * b + 0.03 * w; d[i] = w * 0.6 + b * 2.5; }
      const loop = (type, f, q) => {
        const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
        const flt = c.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
        const g = c.createGain(); g.gain.value = 0;
        src.connect(flt); flt.connect(g); g.connect(this.master); src.start(0, Math.random());
        return { flt, g };
      };
      this.road = loop('bandpass', 900, 0.7);
      this.skid = loop('bandpass', 1700, 6);
      this.wind = loop('lowpass', 420, 0.5);
    }

    setEnabled(on) {
      this.on = on;
      if (this.master) this.master.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.05);
    }
    suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }
    resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); }

    // idle: engine ticking over, nothing else
    update(car, dt, active) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime, k = 0.04;
      if (!car || !active) {
        this.eGain.gain.setTargetAtTime(car ? 0.05 : 0, t, 0.2);
        this.road.g.gain.setTargetAtTime(0, t, 0.1);
        this.skid.g.gain.setTargetAtTime(0, t, 0.1);
        this.wind.g.gain.setTargetAtTime(0, t, 0.1);
        this.tGain.gain.setTargetAtTime(0, t, 0.1);
        if (car) { const f = (900 / 60) * 2 * this.snd.pitch; this.o1.frequency.setTargetAtTime(f, t, k); this.o2.frequency.setTargetAtTime(f, t, k); this.o3.frequency.setTargetAtTime(f / 2, t, k); }
        return;
      }
      const rpm = car.rpm, thr = car.throttle, snd = this.snd;
      const f = (rpm / 60) * 2 * snd.pitch;
      this.o1.frequency.setTargetAtTime(f, t, k);
      this.o2.frequency.setTargetAtTime(f * 1.005, t, k);
      this.o3.frequency.setTargetAtTime(f / 2, t, k);
      this.eFilter.frequency.setTargetAtTime((260 + thr * 1500 + rpm * 0.18) * Math.sqrt(snd.pitch), t, k);
      if (snd.turbo) {
        const boost = thr * clamp((rpm - 3200) / 3800, 0, 1);
        this.tOsc.frequency.setTargetAtTime(1800 + rpm * 0.32, t, 0.08);
        this.tGain.gain.setTargetAtTime(0.014 * snd.turbo * boost, t, 0.12);
        // blow-off valve when lifting at boost
        if (this.lastThr > 0.6 && thr === 0 && rpm > 4500) this.burst(0.3, 3200, 0.1 * snd.turbo, 'highpass');
      }
      this.lastThr = thr;
      this.eGain.gain.setTargetAtTime(0.06 + thr * 0.1 + (rpm / 8000) * 0.05, t, k);

      const sp = car.speed, s = car.surf || {};
      const ground = car.air ? 0 : 1;
      const loose = s.loose ? 1 : 0;
      this.road.flt.frequency.setTargetAtTime(loose ? 600 + sp * 14 : 260 + sp * 5, t, 0.1);
      this.road.g.gain.setTargetAtTime(ground * clamp(sp / 28, 0, 1) * (loose ? 0.32 : 0.12) + ground * car.slip * loose * 0.12, t, 0.06);
      const squeal = !loose && car.slip > 0.35 ? clamp((car.slip - 0.35) * 0.5, 0, 0.22) : 0;
      this.skid.flt.frequency.setTargetAtTime(1500 + Math.sin(t * 9) * 120, t, 0.05);
      this.skid.g.gain.setTargetAtTime(ground * squeal, t, 0.05);
      this.wind.g.gain.setTargetAtTime(clamp((sp * sp) / 2400, 0, 1) * 0.16, t, 0.2);

      // anti-lag pops when lifting off at high revs
      this.popT -= dt;
      if (thr === 0 && rpm > 5200 && this.popT <= 0 && Math.random() < dt * 9 * snd.pops) { this.pop(); this.popT = 0.08; }
    }

    burst(dur, freq, gain, type) {
      if (!this.ctx) return;
      const c = this.ctx, t = c.currentTime;
      const src = c.createBufferSource(); src.buffer = this.noiseBuf;
      const flt = c.createBiquadFilter(); flt.type = type || 'lowpass'; flt.frequency.value = freq;
      const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(flt); flt.connect(g); g.connect(this.master);
      src.start(t, Math.random() * 1.5, dur + 0.05);
    }
    pop() { this.burst(0.07, 260, 0.45, 'bandpass'); }
    crash(v) { this.burst(0.35 + Math.min(0.4, v * 0.02), 700, clamp(v / 12, 0.2, 1)); this.burst(0.12, 2600, clamp(v / 25, 0.05, 0.4), 'highpass'); }
    thud(v) { this.burst(0.22, 160, clamp(v / 10, 0.15, 0.8)); }

    beep(freq, dur) {
      if (!this.ctx) return;
      const c = this.ctx, t = c.currentTime;
      const o = c.createOscillator(); o.type = 'square'; o.frequency.value = freq;
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  G.Audio = Audio;
})(PR);
