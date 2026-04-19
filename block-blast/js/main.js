// Точка входа: инициализация игры, обработка drag & drop, основной цикл отрисовки.
// Связывает модули game / renderer / particles / audio / storage с DOM.

import {
    createState,
    emptyGrid,
    canPlace,
    canPlaceAnywhere,
    placeShape,
    findClears,
    applyClears,
    scoreForMove,
    maybeRefillTray,
    hasAnyValidMove,
    BOARD_SIZE,
} from './game.js';
import { BoardRenderer, drawShapeToCanvas } from './renderer.js';
import { shapeBounds } from './shapes.js';
import { ParticleSystem } from './particles.js';
import { Sfx } from './audio.js';
import { Storage } from './storage.js';
import { loadDaily, recordEvent } from './daily.js';

const TRAY_CELL_PX = 22;    // размер ячейки при отрисовке фигур на лотке
const DRAG_LIFT_PX = 60;    // на сколько поднимаем центр фигуры над пальцем при drag (удобство на мобилках)

const $board = document.getElementById('board');
const $fx = document.getElementById('fx');
const $tray = document.getElementById('tray');
const $score = document.getElementById('score');
const $high = document.getElementById('highscore');
const $restart = document.getElementById('restart');
const $overlay = document.getElementById('game-over');
const $overlayRestart = document.getElementById('overlay-restart');
const $finalScore = document.getElementById('final-score');
const $finalBest = document.getElementById('final-best');
const $combo = document.getElementById('combo');

const renderer = new BoardRenderer($board, BOARD_SIZE);
const particles = new ParticleSystem($fx);

let state = createState();
state.highScore = Storage.loadHighScore();
let daily = loadDaily();

// Восстанавливаем сохранённую партию при наличии.
restoreSaved();

let drag = null;   // текущий drag-контекст
let uiDirty = true;

renderTrayAll();
updateHud();
renderDaily();
requestAnimationFrame(loop);

// --- Cохранённая партия ---
function restoreSaved() {
    const saved = Storage.loadState();
    if (saved && saved.size === BOARD_SIZE && Array.isArray(saved.grid) && Array.isArray(saved.tray)) {
        state.grid = saved.grid;
        state.tray = saved.tray;
        state.score = saved.score || 0;
        state.comboStreak = saved.comboStreak || 0;
    }
}

function saveGame() {
    if (state.gameOver) return;
    Storage.saveState(state);
}

// --- Основной цикл: отрисовка поля, частиц, адаптация размеров ---
function loop() {
    renderer.draw(state.grid);
    if (particles.isActive) {
        particles.update();
        particles.draw();
    } else {
        // Очистим слой, чтобы не было артефактов.
        const c = $fx.getContext('2d');
        c.clearRect(0, 0, $fx.width, $fx.height);
    }
    requestAnimationFrame(loop);
}

// --- Перерисовка лотка фигур ---
function renderTrayAll() {
    $tray.innerHTML = '';
    state.tray.forEach((shape, idx) => {
        const slot = document.createElement('div');
        slot.className = 'piece-slot' + (shape == null ? ' used' : '');
        slot.dataset.idx = String(idx);
        if (shape) {
            const cv = document.createElement('canvas');
            drawShapeToCanvas(cv, shape, TRAY_CELL_PX);
            slot.appendChild(cv);
            attachDragHandlers(slot, cv, idx);
        }
        $tray.appendChild(slot);
    });
}

// --- Drag & drop ---
function attachDragHandlers(slot, canvas, idx) {
    const start = (ev) => {
        ev.preventDefault();
        const pt = pointFromEvent(ev);
        beginDrag(idx, pt, slot);
    };
    canvas.addEventListener('pointerdown', start);
}

function beginDrag(idx, pt, slot) {
    const shape = state.tray[idx];
    if (!shape) return;

    const ghost = document.createElement('canvas');
    ghost.className = 'drag-ghost';

    // Размер ячейки на доске = целевой размер и на ghost'е.
    const boardRect = $board.getBoundingClientRect();
    const boardCell = boardRect.width / BOARD_SIZE;
    drawShapeToCanvas(ghost, shape, boardCell);
    document.body.appendChild(ghost);

    slot.classList.add('dragging');

    const bounds = shapeBounds(shape);
    const ghostW = bounds.w * boardCell;
    const ghostH = bounds.h * boardCell;

    drag = {
        idx,
        shape,
        ghost,
        slot,
        boardCell,
        ghostW,
        ghostH,
        // Смещение, чтобы показалось красиво над пальцем.
        offsetY: DRAG_LIFT_PX,
    };

    moveGhost(pt);

    document.addEventListener('pointermove', onPointerMove, { passive: false });
    document.addEventListener('pointerup', onPointerUp, { passive: false });
    document.addEventListener('pointercancel', onPointerUp, { passive: false });
}

function onPointerMove(ev) {
    if (!drag) return;
    ev.preventDefault();
    const pt = pointFromEvent(ev);
    moveGhost(pt);
    updatePreviewFromPointer(pt);
}

function onPointerUp(ev) {
    if (!drag) return;
    ev.preventDefault();
    const pt = pointFromEvent(ev);
    const snap = snapToBoard(pt);
    const { shape, idx, slot, ghost } = drag;

    let placed = false;
    if (snap && canPlace(state.grid, shape, snap.col, snap.row)) {
        placed = true;
        doPlace(shape, snap.col, snap.row);
        state.tray[idx] = null;
    }

    ghost.remove();
    slot.classList.remove('dragging');
    renderer.setPreview(null);

    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('pointercancel', onPointerUp);

    drag = null;

    if (!placed) {
        Sfx.invalid();
        // Обновим только этот слот (чтобы убрать состояние dragging).
        renderTrayAll();
        return;
    }

    // После успешной раскладки — обновление UI.
    if (maybeRefillTray(state)) renderTrayAll();
    else renderTrayAll();

    updateDaily();
    checkGameOver();
    saveGame();
}

// Превращает pointer-event координаты в {clientX, clientY}.
function pointFromEvent(ev) {
    return { x: ev.clientX, y: ev.clientY };
}

function moveGhost(pt) {
    if (!drag) return;
    // Центрируем фигуру по X, и поднимаем выше пальца по Y.
    const x = pt.x - drag.ghostW / 2;
    const y = pt.y - drag.ghostH / 2 - drag.offsetY;
    drag.ghost.style.transform = `translate(${x}px, ${y}px)`;
}

// Определяем, в какую позицию на доске попадёт фигура (привязка по левой-верхней ячейке).
function snapToBoard(pt) {
    if (!drag) return null;
    const rect = $board.getBoundingClientRect();
    // Считаем позицию левого-верхнего угла ghost-фигуры.
    const leftPx = pt.x - drag.ghostW / 2 - rect.left;
    const topPx = pt.y - drag.ghostH / 2 - drag.offsetY - rect.top;

    const col = Math.round(leftPx / drag.boardCell);
    const row = Math.round(topPx / drag.boardCell);

    const { w, h } = shapeBounds(drag.shape);
    if (col < 0 || row < 0 || col + w > BOARD_SIZE || row + h > BOARD_SIZE) return null;
    return { col, row };
}

function updatePreviewFromPointer(pt) {
    if (!drag) return;
    const snap = snapToBoard(pt);
    if (!snap) {
        renderer.setPreview(null);
        return;
    }
    const valid = canPlace(state.grid, drag.shape, snap.col, snap.row);
    const cells = drag.shape.cells.map(([c, r]) => [snap.col + c, snap.row + r]);

    let fullLines = null;
    if (valid) {
        // Прикинем, какие линии закроются после размещения — для подсветки.
        const tmp = state.grid.map((row) => row.slice());
        for (const [x, y] of cells) tmp[y][x] = drag.shape.color;
        fullLines = findClears(tmp);
    }
    renderer.setPreview(cells, drag.shape.color, valid);
    if (renderer.preview) renderer.preview.fullLines = fullLines;
}

// --- Размещение фигуры + очистка линий + очки ---
function doPlace(shape, col, row) {
    const placed = placeShape(state.grid, shape, col, row);
    renderer.triggerPlaceAnim(placed, shape.color);
    Sfx.place();
    recordEvent(daily, { type: 'place' });

    const clears = findClears(state.grid);
    const linesCleared = clears.rows.length + clears.cols.length;

    if (linesCleared > 0) {
        state.comboStreak += 1;
        recordEvent(daily, { type: 'lines', amount: linesCleared });
        if (linesCleared >= 2) recordEvent(daily, { type: 'double' });
        if (state.comboStreak >= 2) recordEvent(daily, { type: 'combo' });
        // Готовим вспышки и частицы на клетках перед очисткой.
        const rect = $board.getBoundingClientRect();
        const cellPx = rect.width / BOARD_SIZE;
        const cellsToClear = [];
        for (const r of clears.rows) for (let c = 0; c < BOARD_SIZE; c++) cellsToClear.push(c + ',' + r);
        for (const c of clears.cols) for (let r = 0; r < BOARD_SIZE; r++) cellsToClear.push(c + ',' + r);

        renderer.triggerClearAnim(new Set(cellsToClear), state.grid);

        for (const k of new Set(cellsToClear)) {
            const [x, y] = k.split(',').map(Number);
            const color = state.grid[y][x];
            if (color !== -1) {
                particles.burst(x * cellPx, y * cellPx, cellPx, color);
            }
        }

        applyClears(state.grid, clears);

        const pts = scoreForMove(shape, linesCleared, state.comboStreak);
        state.score += pts;

        Sfx.clear(linesCleared);
        if (linesCleared >= 2 || state.comboStreak >= 2) {
            Sfx.combo();
            showCombo(linesCleared, state.comboStreak);
        }
    } else {
        state.comboStreak = 0;
        state.score += scoreForMove(shape, 0, 0);
    }

    if (state.score > state.highScore) {
        state.highScore = state.score;
        Storage.saveHighScore(state.highScore);
    }

    recordEvent(daily, { type: 'score', score: state.score });
    updateHud(true);
}

function showCombo(lines, streak) {
    let label;
    if (lines >= 3) label = `${lines}x COMBO!`;
    else if (streak >= 3) label = `STREAK x${streak}`;
    else label = 'COMBO!';
    $combo.textContent = label;
    $combo.classList.remove('show');
    // force reflow чтобы анимация перезапустилась
    void $combo.offsetWidth;
    $combo.classList.add('show');
    clearTimeout(showCombo._t);
    showCombo._t = setTimeout(() => $combo.classList.remove('show'), 1100);
}

function updateHud(popScore = false) {
    $score.textContent = String(state.score);
    $high.textContent = String(state.highScore);
    if (popScore) {
        $score.classList.remove('pop');
        void $score.offsetWidth;
        $score.classList.add('pop');
        setTimeout(() => $score.classList.remove('pop'), 220);
    }
}

function updateDaily() {
    if (!daily) return;
    renderDaily();
}

function renderDaily() {
    const host = document.getElementById('daily');
    if (!host || !daily) return;
    host.innerHTML = '';
    for (const q of daily.quests) {
        const item = document.createElement('div');
        item.className = 'daily-item' + (q.done ? ' done' : '');
        const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
        item.innerHTML = `
            <div class="daily-label">${q.label}</div>
            <div class="daily-bar"><div class="daily-fill" style="width:${pct}%"></div></div>
            <div class="daily-count">${q.progress}/${q.target}</div>
        `;
        host.appendChild(item);
    }
}

function checkGameOver() {
    if (!hasAnyValidMove(state)) {
        state.gameOver = true;
        Sfx.gameOver();
        $finalScore.textContent = String(state.score);
        $finalBest.textContent = String(state.highScore);
        $overlay.classList.remove('hidden');
        Storage.clearState();
    }
}

// --- Restart ---
function restart() {
    state = createState();
    state.highScore = Storage.loadHighScore();
    renderer.setPreview(null);
    renderTrayAll();
    updateHud();
    $overlay.classList.add('hidden');
    Storage.clearState();
}

$restart.addEventListener('click', restart);
$overlayRestart.addEventListener('click', restart);

// --- Resize-устойчивость ---
const ro = new ResizeObserver(() => {
    renderer.resize();
    particles.resize();
});
ro.observe($board);
window.addEventListener('orientationchange', () => {
    setTimeout(() => {
        renderer.resize();
        particles.resize();
    }, 100);
});

// Отключаем скролл при перетаскивании на мобильном.
document.addEventListener('touchmove', (e) => {
    if (drag) e.preventDefault();
}, { passive: false });
