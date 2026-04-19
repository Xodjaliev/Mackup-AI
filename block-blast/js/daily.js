// Ежедневные задания. Каждый день детерминированно генерируется 3 квеста.
// Хранятся в localStorage через Storage.

import { Storage } from './storage.js';

const QUEST_TEMPLATES = [
    { id: 'score', label: 'Набрать 500 очков', target: 500, check: (s, ev) => s.score >= 500 },
    { id: 'lines', label: 'Очистить 10 линий', target: 10, counterKey: 'lines' },
    { id: 'combo', label: 'Сделать 2 комбо', target: 2, counterKey: 'combo' },
    { id: 'place',  label: 'Разместить 30 фигур', target: 30, counterKey: 'place' },
    { id: 'double', label: 'Очистить 2 линии за ход', target: 1, counterKey: 'double' },
];

function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function loadDaily() {
    const saved = Storage.loadDaily();
    if (saved && saved.day === todayKey()) return saved;
    // Генерируем 3 свежих задания.
    const shuffled = [...QUEST_TEMPLATES].sort(() => Math.random() - 0.5).slice(0, 3);
    const data = {
        day: todayKey(),
        quests: shuffled.map((q) => ({
            id: q.id, label: q.label, target: q.target, progress: 0, done: false,
        })),
        counters: { lines: 0, combo: 0, place: 0, double: 0 },
    };
    Storage.saveDaily(data);
    return data;
}

export function recordEvent(daily, event) {
    if (!daily) return [];
    const finishedNow = [];
    daily.counters[event.type] = (daily.counters[event.type] || 0) + (event.amount || 1);
    for (const quest of daily.quests) {
        if (quest.done) continue;
        if (quest.id === 'score') {
            quest.progress = Math.min(quest.target, event.score || quest.progress);
        } else {
            const key = quest.id === 'double' ? 'double' : quest.id;
            quest.progress = Math.min(quest.target, daily.counters[key] || 0);
        }
        if (quest.progress >= quest.target) {
            quest.done = true;
            finishedNow.push(quest);
        }
    }
    Storage.saveDaily(daily);
    return finishedNow;
}
