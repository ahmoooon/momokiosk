'use client';

// Web Audio beeps for the keycard reader. iOS only allows audio after a user
// gesture, so unlockAudio() is called inside the first tap. Every beep also has
// a visual twin (LED flash + caption) in the UI.
let ctx: AudioContext | null = null;

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

export async function unlockAudio(): Promise<boolean> {
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
      if (!Ctor) return false;
      ctx = new Ctor();
    }
    if (ctx.state !== 'running') {
      await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 300))]);
    }
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

export function isAudioRunning(): boolean {
  return ctx?.state === 'running';
}

function tone(freqHz: number, startInSec: number, durationSec: number): void {
  if (!ctx || ctx.state !== 'running') return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t0 = ctx.currentTime + startInSec;
  osc.type = 'sine';
  osc.frequency.value = freqHz;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(0.25, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + durationSec + 0.02);
}

/** Card detected: one 1 kHz tone, 120 ms. */
export function playDetectBeep(): void {
  tone(1000, 0, 0.12);
}

/** Keycard ready: two 1.4 kHz tones, 90 ms each, 80 ms apart. */
export function playSuccessBeeps(): void {
  tone(1400, 0, 0.09);
  tone(1400, 0.17, 0.09);
}
