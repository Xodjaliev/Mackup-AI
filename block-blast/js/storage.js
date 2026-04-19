// Сохранение в localStorage: рекорд, текущая партия, ежедневные задания.

const KEY_HIGH = 'blockblast.highscore';
const KEY_STATE = 'blockblast.state';
const KEY_DAILY = 'blockblast.daily';

export const Storage = {
    loadHighScore() {
        try { return parseInt(localStorage.getItem(KEY_HIGH) || '0', 10) || 0; }
        catch { return 0; }
    },
    saveHighScore(v) {
        try { localStorage.setItem(KEY_HIGH, String(v)); } catch {}
    },

    loadState() {
        try {
            const raw = localStorage.getItem(KEY_STATE);
            return raw ? JSON.parse(raw) : null;
        } catch { return null; }
    },
    saveState(state) {
        try {
            const snapshot = {
                size: state.size,
                grid: state.grid,
                tray: state.tray,
                score: state.score,
                comboStreak: state.comboStreak,
            };
            localStorage.setItem(KEY_STATE, JSON.stringify(snapshot));
        } catch {}
    },
    clearState() {
        try { localStorage.removeItem(KEY_STATE); } catch {}
    },

    loadDaily() {
        try {
            const raw = localStorage.getItem(KEY_DAILY);
            return raw ? JSON.parse(raw) : null;
        } catch { return null; }
    },
    saveDaily(data) {
        try { localStorage.setItem(KEY_DAILY, JSON.stringify(data)); } catch {}
    },
};
