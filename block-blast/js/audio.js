// Простые звуки через WebAudio API — без внешних файлов.
// Звуки включаются после первого пользовательского взаимодействия.

let ctx = null;
let enabled = true;

function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { enabled = false; return null; }
        try { ctx = new AC(); } catch { enabled = false; return null; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
}

function tone(freq, duration, { type = 'sine', gain = 0.15, attack = 0.005, release = 0.1 } = {}) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(gain, now + attack);
    g.gain.linearRampToValueAtTime(0, now + duration);
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + release);
}

export const Sfx = {
    place() {
        tone(420, 0.08, { type: 'triangle', gain: 0.12 });
    },
    clear(lines = 1) {
        const base = 520;
        for (let i = 0; i < Math.max(1, lines); i++) {
            setTimeout(() => {
                tone(base + i * 140, 0.14, { type: 'sine', gain: 0.18 });
                tone(base * 1.5 + i * 140, 0.16, { type: 'triangle', gain: 0.1 });
            }, i * 90);
        }
    },
    invalid() {
        tone(160, 0.12, { type: 'sawtooth', gain: 0.08 });
    },
    combo() {
        tone(660, 0.1, { type: 'square', gain: 0.1 });
        setTimeout(() => tone(880, 0.12, { type: 'square', gain: 0.1 }), 80);
        setTimeout(() => tone(1040, 0.14, { type: 'triangle', gain: 0.12 }), 160);
    },
    gameOver() {
        tone(320, 0.2, { type: 'sawtooth', gain: 0.15 });
        setTimeout(() => tone(220, 0.3, { type: 'sawtooth', gain: 0.15 }), 140);
    },
};
