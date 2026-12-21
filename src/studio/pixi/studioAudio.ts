/**
 * Hearth & Roast Studio — @pixi/sound v6 Procedural Tactile Foley Engine
 *
 * Synthesizes tiny deterministic 16-bit PCM WAV data URIs in memory (zero external
 * audio assets or network fetches) and registers them through @pixi/sound on a
 * dedicated 'sfx' channel. Follows all pixijs-sound rules:
 * - Browser-guarded dynamic import so Node unit tests never crash on missing DOM.
 * - sound.disableAutoPause = true so clicking outside an iframe never freezes audio.
 * - Never queues sounds before the first user pointer/keyboard gesture.
 */

export type StudioSfxCue = 'key_tick' | 'pop_hop' | 'snap_capture' | 'switch_mode' | 'undo_soft';

type PixiSoundLib = typeof import('@pixi/sound')['sound'];

let soundLib: PixiSoundLib | null = null;
let initPromise: Promise<PixiSoundLib | null> | null = null;
let unlocked = false;
let muted = false;

/** Encodes a mono 16-bit PCM Float32Array into a base64 WAV data URL */
function encodeMonoWavDataUri(samples: Float32Array, sampleRate = 22050): string {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function buildCueWav(cue: StudioSfxCue): string {
  const sr = 22050;
  const durSec =
    cue === 'key_tick'
      ? 0.045
      : cue === 'pop_hop'
        ? 0.095
        : cue === 'snap_capture'
          ? 0.08
          : cue === 'switch_mode'
            ? 0.075
            : 0.065;
  const count = Math.floor(sr * durSec);
  const samples = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const t = i / sr;
    const u = i / count;
    if (cue === 'key_tick') {
      const env = Math.exp(-u * 9);
      samples[i] = Math.sin(2 * Math.PI * (620 - 180 * u) * t) * env * 0.28;
    } else if (cue === 'pop_hop') {
      const env = Math.sin(Math.PI * Math.min(1, u * 1.1)) * Math.exp(-u * 4.5);
      const freq = 260 + 290 * Math.pow(u, 0.65);
      samples[i] = Math.sin(2 * Math.PI * freq * t) * env * 0.32;
    } else if (cue === 'snap_capture') {
      const env = Math.exp(-u * 7.5);
      const tone = Math.sin(2 * Math.PI * 880 * t) + 0.55 * Math.sin(2 * Math.PI * 1320 * t);
      samples[i] = tone * env * 0.2;
    } else if (cue === 'switch_mode') {
      const env = Math.exp(-u * 6.5);
      const freq = 420 + 220 * u;
      samples[i] = Math.sin(2 * Math.PI * freq * t) * env * 0.24;
    } else {
      // undo_soft
      const env = Math.exp(-u * 7.0);
      const freq = 460 - 160 * u;
      samples[i] = Math.sin(2 * Math.PI * freq * t) * env * 0.24;
    }
  }
  return encodeMonoWavDataUri(samples, sr);
}

async function ensureSoundReady(): Promise<PixiSoundLib | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (soundLib) return soundLib;
  if (initPromise) return initPromise;

  initPromise = import('@pixi/sound')
    .then((mod) => {
      const s = mod.sound;
      // Iframe-safe: prevent focus loss from permanently pausing studio SFX
      s.disableAutoPause = true;
      s.channel('sfx').volume = 0.42;

      const cues: StudioSfxCue[] = [
        'key_tick',
        'pop_hop',
        'snap_capture',
        'switch_mode',
        'undo_soft',
      ];
      for (const cue of cues) {
        if (!s.exists(cue)) {
          s.add(cue, {
            url: buildCueWav(cue),
            preload: true,
            channel: 'sfx',
            singleInstance: true,
          });
        }
      }
      soundLib = s;
      return s;
    })
    .catch(() => null);

  return initPromise;
}

/** Call inside a pointerdown/keydown listener to safely unlock WebAudio & preload cues */
export function unlockStudioAudio(): void {
  if (unlocked) return;
  unlocked = true;
  void ensureSoundReady();
}

export function isStudioAudioMuted(): boolean {
  return muted;
}

export function setStudioAudioMuted(nextMuted: boolean): void {
  muted = nextMuted;
  if (soundLib) {
    soundLib.channel('sfx').muted = nextMuted;
  }
}

export function playStudioSfx(cue: StudioSfxCue, speed = 1.0): void {
  if (muted || !unlocked || typeof window === 'undefined') return;
  if (soundLib) {
    try {
      if (soundLib.exists(cue)) {
        void soundLib.play(cue, { speed });
      }
    } catch {
      // ignore autoplay rejections cleanly
    }
    return;
  }
  void ensureSoundReady().then((s) => {
    if (!s || muted || !s.exists(cue)) return;
    try {
      void s.play(cue, { speed });
    } catch {
      // ignore
    }
  });
}
