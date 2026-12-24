import confetti from 'canvas-confetti';

let soundEnabled = true;
let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

export function toggleSoundEnabled(): boolean {
  soundEnabled = !soundEnabled;
  return soundEnabled;
}

function playTone(freq: number, startTimeOffset: number, duration: number, type: OscillatorType = 'triangle', gainVal = 0.16) {
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startTimeOffset);

  gain.gain.setValueAtTime(0.001, ctx.currentTime + startTimeOffset);
  gain.gain.exponentialRampToValueAtTime(gainVal, ctx.currentTime + startTimeOffset + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startTimeOffset + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(ctx.currentTime + startTimeOffset);
  osc.stop(ctx.currentTime + startTimeOffset + duration + 0.02);
}

export function playClickSound() {
  playTone(580, 0, 0.07, 'sine', 0.1);
}

export function playCorrectSound(withMiniConfetti = true) {
  playTone(523.25, 0, 0.11, 'triangle', 0.18); // C5
  playTone(659.25, 0.09, 0.11, 'triangle', 0.18); // E5
  playTone(783.99, 0.18, 0.18, 'triangle', 0.2); // G5
  playTone(1046.5, 0.28, 0.25, 'triangle', 0.2); // C6

  if (withMiniConfetti) {
    confetti({
      particleCount: 45,
      spread: 60,
      origin: { y: 0.72 },
      colors: ['#38bdf8', '#fbbf24', '#34d399', '#f472b6', '#a78bfa'],
    });
  }
}

export function playEncourageSound() {
  // Soft, gentle 2-note boop so Grade 4 kids never feel discouraged
  playTone(392.0, 0, 0.14, 'sine', 0.14);
  playTone(349.23, 0.13, 0.2, 'sine', 0.12);
}

export function playCelebrationFanfare() {
  playTone(523.25, 0, 0.12, 'triangle', 0.2);
  playTone(659.25, 0.11, 0.12, 'triangle', 0.2);
  playTone(783.99, 0.22, 0.12, 'triangle', 0.2);
  playTone(1046.5, 0.34, 0.38, 'triangle', 0.24);

  confetti({
    particleCount: 110,
    spread: 90,
    origin: { y: 0.6 },
    colors: ['#fbbf24', '#34d399', '#38bdf8', '#fb7185', '#a78bfa'],
  });
}

export function playFeedPetSound() {
  playTone(660, 0, 0.09, 'sine', 0.16);
  playTone(880, 0.09, 0.12, 'sine', 0.18);
  playTone(990, 0.2, 0.16, 'triangle', 0.18);
}

export const ENCOURAGE_MESSAGES_VI = [
  'Gần đúng rồi! Con bình tĩnh thử lại một lần nữa nhé! 💪',
  'Không sao đâu! Sai một chút là cách để mình nhớ bài lâu hơn đấy! 🌟',
  'Cố lên nào! Con nghe hoặc đọc kỹ lại rồi chọn nhé! 🦊',
  'Suýt chính xác rồi! Thử lại nào nhà thám hiểm nhí ơi! 🚀',
];

export const PRAISE_MESSAGES_VI = [
  'Tuyệt vời quá! Chính xác 100%! 🎉',
  'Giỏi lắm! Con nhớ bài siêu nhanh! ⭐',
  'Xuất sắc! Thú cưng đang nhảy múa mừng con kìa! 🐉',
  'Quá đỉnh luôn! Tiếp tục phát huy nhé! 💎',
];
