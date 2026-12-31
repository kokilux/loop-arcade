import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import type { Theme } from './data';
import type { Save } from './store';

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

let ctx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (ctx) return ctx;
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
  if (!AudioCtx) return null;
  ctx = new AudioCtx();
  return ctx;
}

function tone(save: Save, t: Theme, hz: number, duration = 0.09, delay = 0, volume = 0.07) {
  if (!save.sound) return;
  try {
    const audioCtx = getAudioContext();
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    const when = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = t.wave;
    osc.frequency.setValueAtTime(hz, when);
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(gain).connect(audioCtx.destination);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(when);
    osc.stop(when + duration + 0.02);
  } catch {}
}

export function sound(
  save: Save,
  t: Theme,
  type: 'line' | 'bad' | 'mark' | 'clear' | 'button' | 'reward' | 'SSR' | 'UR',
  combo = 0
) {
  const base = t.id === 'lcd' ? 220 : t.id === 'vector' ? 330 : 392;
  if (type === 'line') {
    tone(save, t, base * Math.pow(2, (t.melody[combo % t.melody.length] || 0) / 12), combo >= 10 ? 0.17 : 0.11, 0, combo >= 10 ? 0.09 : 0.065);
    if (combo >= 3 && combo % 5 === 0) tone(save, t, base * 2, 0.22, 0.06, 0.045);
  }
  if (type === 'bad') {
    tone(save, t, 220, 0.12, 0, 0.1);
    tone(save, t, 145, 0.18, 0.11, 0.09);
    tone(save, t, 85, 0.2, 0.23, 0.08);
  }
  if (type === 'mark') tone(save, t, base * 0.7, 0.05, 0, 0.035);
  if (type === 'button') tone(save, t, base * 1.5, 0.045, 0, 0.03);
  if (type === 'clear') {
    [0, 4, 7, 12, 16, 19].forEach((step, i) => tone(save, t, base * Math.pow(2, step / 12), 0.3, i * 0.085, 0.08));
    tone(save, t, base * 0.5, 0.45, 0.51, 0.055);
  }
  if (type === 'SSR' || type === 'UR') {
    const notes = type === 'UR' ? [0, 7, 12, 16, 19, 24, 19, 24] : [0, 4, 7, 12, 19];
    notes.forEach((step, i) => tone(save, t, base * 2 ** (step / 12), 0.36, i * 0.09, 0.055));
    tone(save, t, base / 2, 0.62, 0, 0.05);
  }
  if (type === 'reward') {
    [0, 4, 7, 12].forEach((step, i) => tone(save, t, base * Math.pow(2, step / 12), 0.25, i * 0.075, 0.07));
  }
}

export function vibrate(pattern: number | number[]) {
  if (Capacitor.isNativePlatform()) {
    const feedback = Array.isArray(pattern) && pattern[0]===60
      ? Haptics.notification({type:NotificationType.Error})
      : Haptics.impact({style:Array.isArray(pattern)?ImpactStyle.Medium:ImpactStyle.Light});
    void feedback.catch(()=>{});
    return;
  }
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {}
}
