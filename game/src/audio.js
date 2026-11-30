// Tiny synthesized sound effects for Cinderwild: no audio files, just the WebAudio
// oscillator, so the game stays a handful of static files with no network requests.

let ctx = null;

function audioCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

function blip(freq, dur, type, gainValue, slideTo) {
  const ac = audioCtx();
  if (!ac) return;
  if (ac.state === 'suspended') void ac.resume();
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  gain.gain.setValueAtTime(gainValue, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

export const sfx = {
  chop() { blip(190, 0.09, 'triangle', 0.12, 90); },
  pickup() { blip(520, 0.12, 'sine', 0.12, 880); },
  craft() { blip(330, 0.18, 'square', 0.07, 660); },
  hurt() { blip(140, 0.25, 'sawtooth', 0.14, 60); },
  wolf() { blip(220, 0.5, 'sawtooth', 0.05, 110); },
  eat() { blip(440, 0.1, 'sine', 0.1, 620); },
  dawn() { blip(392, 0.4, 'sine', 0.08, 784); },
};
