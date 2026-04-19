// Чистая игровая логика: состояние поля, проверки, размещение, очистка линий.
// Никаких ссылок на DOM — всё это рендерится отдельно.

import { randomShape, shapeBounds } from './shapes.js';

export const BOARD_SIZE = 8;
export const TRAY_SIZE = 3;

export function createState() {
    return {
        size: BOARD_SIZE,
        grid: emptyGrid(BOARD_SIZE),
        tray: [randomShape(), randomShape(), randomShape()],
        score: 0,
        highScore: 0,
        comboStreak: 0,
        gameOver: false,
    };
}

export function emptyGrid(size) {
    const g = new Array(size);
    for (let r = 0; r < size; r++) {
        g[r] = new Array(size).fill(-1); // -1 = пусто, иначе индекс цвета.
    }
    return g;
}

// Проверка: влезет ли фигура на поле по заданной позиции.
export function canPlace(grid, shape, col, row) {
    const size = grid.length;
    for (const [c, r] of shape.cells) {
        const x = col + c;
        const y = row + r;
        if (x < 0 || y < 0 || x >= size || y >= size) return false;
        if (grid[y][x] !== -1) return false;
    }
    return true;
}

// Помещается ли фигура хоть где-нибудь на поле.
export function canPlaceAnywhere(grid, shape) {
    const { w, h } = shapeBounds(shape);
    const size = grid.length;
    for (let r = 0; r <= size - h; r++) {
        for (let c = 0; c <= size - w; c++) {
            if (canPlace(grid, shape, c, r)) return true;
        }
    }
    return false;
}

// Размещение фигуры. Возвращает список клеток, на которые она легла.
export function placeShape(grid, shape, col, row) {
    const placed = [];
    for (const [c, r] of shape.cells) {
        const x = col + c;
        const y = row + r;
        grid[y][x] = shape.color;
        placed.push([x, y]);
    }
    return placed;
}

// Находит заполненные строки и колонки и возвращает их, не изменяя поле.
export function findClears(grid) {
    const size = grid.length;
    const fullRows = [];
    const fullCols = [];

    for (let r = 0; r < size; r++) {
        let full = true;
        for (let c = 0; c < size; c++) {
            if (grid[r][c] === -1) { full = false; break; }
        }
        if (full) fullRows.push(r);
    }

    for (let c = 0; c < size; c++) {
        let full = true;
        for (let r = 0; r < size; r++) {
            if (grid[r][c] === -1) { full = false; break; }
        }
        if (full) fullCols.push(c);
    }

    return { rows: fullRows, cols: fullCols };
}

// Очищает найденные линии. Возвращает множество очищенных клеток.
export function applyClears(grid, clears) {
    const cleared = new Set();
    const size = grid.length;
    for (const r of clears.rows) {
        for (let c = 0; c < size; c++) cleared.add(key(c, r));
    }
    for (const c of clears.cols) {
        for (let r = 0; r < size; r++) cleared.add(key(c, r));
    }
    for (const k of cleared) {
        const [x, y] = parseKey(k);
        grid[y][x] = -1;
    }
    return cleared;
}

export function key(x, y) { return x + ',' + y; }
export function parseKey(k) {
    const [x, y] = k.split(',').map(Number);
    return [x, y];
}

// Подсчёт очков с учётом комбо за несколько линий одновременно.
// Базовая формула: 10 очков за каждую клетку фигуры + бонусы за линии.
export function scoreForMove(shape, clearedLines, comboStreak) {
    const placementPoints = shape.cells.length * 1;
    const linesCleared = clearedLines;
    // Прогрессивный бонус за несколько линий в одном ходе.
    const lineBonus = linesCleared === 0
        ? 0
        : 10 * linesCleared * linesCleared;
    // Бонус за серию ходов подряд с очисткой.
    const streakBonus = comboStreak > 1 ? 5 * (comboStreak - 1) : 0;
    return placementPoints + lineBonus + streakBonus;
}

// Пополнить лоток, если все 3 фигуры использованы.
export function maybeRefillTray(state) {
    const allUsed = state.tray.every((p) => p === null);
    if (allUsed) {
        state.tray = [randomShape(), randomShape(), randomShape()];
        return true;
    }
    return false;
}

// Есть ли на лотке фигура, которую можно куда-то поставить.
export function hasAnyValidMove(state) {
    for (const p of state.tray) {
        if (p && canPlaceAnywhere(state.grid, p)) return true;
    }
    return false;
}
