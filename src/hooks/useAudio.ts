import { useCallback, useRef } from 'react';

/**
 * Bộ tổng hợp hiệu ứng âm thanh Esports Broadcast bằng Web Audio API
 * (không phụ thuộc file MP3 ngoài, độ trễ ~0ms, tương thích OBS Browser Source).
 */
export function useAudio() {
  const ctxRef = useRef<AudioContext | null>(null);

  const getCtx = useCallback(() => {
    if (!ctxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctxRef.current = new AudioCtx();
    }
    if (ctxRef.current.state === 'suspended') {
      ctxRef.current.resume().catch(() => {});
    }
    return ctxRef.current;
  }, []);

  /** Tiếng tích đếm ngược / quay số */
  const playTick = useCallback(() => {
    try {
      const ctx = getCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1100, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.035);

      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } catch {}
  }, [getCtx]);

  /** Tiếng chạm nhẹ khi chọn trước tướng (preview) */
  const playSelect = useCallback(() => {
    try {
      const ctx = getCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.055);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    } catch {}
  }, [getCtx]);

  /** Tiếng Cấm (Ban): bass trầm nặng + nhiễu cắt không khí đầy uy lực */
  const playBan = useCallback(() => {
    try {
      const ctx = getCtx();
      const now = ctx.currentTime;

      // 1. Sub-bass slam (150Hz -> 42Hz)
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(155, now);
      sub.frequency.exponentialRampToValueAtTime(42, now + 0.32);

      subGain.gain.setValueAtTime(0.4, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      sub.connect(subGain);
      subGain.connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.36);

      // 2. Dark metallic fifth undertone
      const low = ctx.createOscillator();
      const lowGain = ctx.createGain();
      low.type = 'sawtooth';
      low.frequency.setValueAtTime(110, now);
      low.frequency.exponentialRampToValueAtTime(65, now + 0.26);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(750, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.26);

      lowGain.gain.setValueAtTime(0.18, now);
      lowGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      low.connect(filter);
      filter.connect(lowGain);
      lowGain.connect(ctx.destination);
      low.start(now);
      low.stop(now + 0.3);

      // 3. Impact noise burst
      const bufferSize = Math.floor(ctx.sampleRate * 0.16);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(900, now);
      noiseFilter.Q.value = 1.2;

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.22, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start(now);
    } catch {}
  }, [getCtx]);

  /** Tiếng Chọn (Pick): hợp âm 2 nốt sáng, chắc và vang kiểu khóa tướng */
  const playPick = useCallback(() => {
    try {
      const ctx = getCtx();
      const now = ctx.currentTime;

      const notes = [
        { freq: 587.33, delay: 0, dur: 0.22, gain: 0.18 },     // D5
        { freq: 880.0, delay: 0.055, dur: 0.32, gain: 0.2 },   // A5
        { freq: 1174.66, delay: 0.11, dur: 0.38, gain: 0.12 }, // D6 shimmer
      ];

      notes.forEach((n) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, now + n.delay);

        gain.gain.setValueAtTime(0.001, now + n.delay);
        gain.gain.linearRampToValueAtTime(n.gain, now + n.delay + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.delay + n.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.delay);
        osc.stop(now + n.delay + n.dur + 0.02);
      });
    } catch {}
  }, [getCtx]);

  /** Tiếng Hoàn tất Ban/Pick / Thắng cuộc: hợp âm fanfare trang trọng */
  const playFanfare = useCallback(() => {
    try {
      const ctx = getCtx();
      const now = ctx.currentTime;
      const chord = [
        { freq: 523.25, delay: 0, dur: 0.45, gain: 0.14 },     // C5
        { freq: 659.25, delay: 0.08, dur: 0.45, gain: 0.14 },  // E5
        { freq: 783.99, delay: 0.16, dur: 0.5, gain: 0.15 },   // G5
        { freq: 1046.5, delay: 0.24, dur: 0.75, gain: 0.18 },  // C6
        { freq: 261.63, delay: 0.24, dur: 0.75, gain: 0.14 },  // C4 bass
      ];

      chord.forEach((n) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.freq, now + n.delay);

        gain.gain.setValueAtTime(0.001, now + n.delay);
        gain.gain.linearRampToValueAtTime(n.gain, now + n.delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.delay + n.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.delay);
        osc.stop(now + n.delay + n.dur + 0.02);
      });
    } catch {}
  }, [getCtx]);

  /** Tiếng cảnh báo hết giờ */
  const playWarning = useCallback(() => {
    try {
      const ctx = getCtx();
      const now = ctx.currentTime;

      [0, 0.18].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(660, now + offset);
        osc.frequency.exponentialRampToValueAtTime(440, now + offset + 0.14);

        gain.gain.setValueAtTime(0.22, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.17);
      });
    } catch {}
  }, [getCtx]);

  /** Tiếng Undo nhẹ */
  const playUndo = useCallback(() => {
    try {
      const ctx = getCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(260, now + 0.11);

      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    } catch {}
  }, [getCtx]);

  return { playTick, playSelect, playBan, playPick, playFanfare, playWarning, playUndo };
}
