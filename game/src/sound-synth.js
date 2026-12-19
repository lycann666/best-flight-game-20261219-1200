// Original WebAudio synthesis: engine hum that follows the throttle,
// wind rush, ring chimes, stall beeps and touchdown thuds. No samples.
// One job: every sound the sortie makes, generated live.

export function createSoundEngine() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windSource = null;
  let windGain = null;
  let muted = false;
  let lastStallBeep = 0;

  function ensureStarted() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    windSource = ctx.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 900;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter).connect(windGain).connect(ctx.destination);
    windSource.start();
    return true;
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  return {
    start: ensureStarted,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
      return muted;
    },
    // Continuous engine + wind, driven by the flight model each frame.
    update(plane, nowSec) {
      if (!ctx) return;
      const on = muted ? 0 : 1;
      engineOsc.frequency.setTargetAtTime(52 + plane.throttle * 118, ctx.currentTime, 0.08);
      engineGain.gain.setTargetAtTime(on * (0.015 + plane.throttle * 0.055), ctx.currentTime, 0.1);
      windGain.gain.setTargetAtTime(on * Math.min(0.09, Math.max(0, (plane.speedKt - 55) / 1600)), ctx.currentTime, 0.15);
      if (plane.stalled && nowSec - lastStallBeep > 0.55) {
        lastStallBeep = nowSec;
        tone(1180, 0.14, 'square', 0.05);
      }
    },
    ringChime(ringNumber) {
      tone(880 + ringNumber * 90, 0.34, 'sine', 0.16);
      tone(1320 + ringNumber * 90, 0.42, 'sine', 0.1);
    },
    missionFanfare() {
      [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.16), i * 130));
    },
    gearClunk() { tone(140, 0.18, 'sine', 0.2, 70); },
    touchdownThud(hard) { tone(hard ? 62 : 88, 0.34, 'sine', hard ? 0.34 : 0.2, 40); },
    crashNoise() { tone(220, 0.8, 'sawtooth', 0.22, 38); },
    click() { tone(660, 0.07, 'triangle', 0.08); },
  };
}
