// Рендерер доски и фигур. Отрисовка через 2D canvas со всеми современными примочками:
// градиент, мягкие тени, скруглённые углы, блик-highlight, подсветка возможного размещения.

import { PALETTE } from './shapes.js';

export class BoardRenderer {
    constructor(canvas, size) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.size = size;
        this.cellPx = 0;
        this.dpr = Math.max(1, window.devicePixelRatio || 1);

        // Анимации очищаемых клеток: key -> {start, color}.
        this.clearAnims = new Map();
        // Анимация появления фигуры: key -> {start, color}.
        this.placeAnims = new Map();

        // Подсветка предпросмотра размещения.
        this.preview = null; // {cells: [[x,y]...], color, valid: bool}

        this.resize();
    }

    resize() {
        const rect = this.canvas.getBoundingClientRect();
        const pixelW = Math.floor(rect.width * this.dpr);
        const pixelH = Math.floor(rect.height * this.dpr);
        this.canvas.width = pixelW;
        this.canvas.height = pixelH;
        this.cellPx = rect.width / this.size;
    }

    // Преобразует клиентские координаты в координаты ячейки, либо null.
    clientToCell(clientX, clientY) {
        const rect = this.canvas.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;
        if (x < 0 || y < 0 || x > rect.width || y > rect.height) return null;
        return {
            col: Math.floor(x / this.cellPx),
            row: Math.floor(y / this.cellPx),
            xInCanvas: x,
            yInCanvas: y,
            rect,
        };
    }

    setPreview(cells, color, valid) {
        this.preview = cells ? { cells, color, valid } : null;
    }

    triggerClearAnim(cells, grid) {
        const now = performance.now();
        for (const k of cells) {
            const [x, y] = k.split(',').map(Number);
            // Сохраняем изначальный цвет, чтобы анимировать исчезновение даже после очистки.
            const color = grid[y][x] === -1 ? 1 : grid[y][x];
            this.clearAnims.set(k, { start: now, color });
        }
    }

    triggerPlaceAnim(cells, color) {
        const now = performance.now();
        cells.forEach(([x, y], i) => {
            this.placeAnims.set(x + ',' + y, { start: now + i * 18, color });
        });
    }

    draw(grid) {
        const ctx = this.ctx;
        const size = this.size;
        const dpr = this.dpr;
        const cell = this.cellPx * dpr;
        const w = this.canvas.width;
        const h = this.canvas.height;
        const now = performance.now();

        ctx.clearRect(0, 0, w, h);

        // Фон доски — слегка подсвеченная сетка.
        this.drawGrid(ctx, size, cell);

        // Подсветка предпросмотра (под блоками, чтобы не перекрывала их).
        if (this.preview) {
            this.drawPreview(ctx, cell, this.preview);
        }

        // Основные блоки.
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                const v = grid[r][c];
                if (v === -1) continue;

                const k = c + ',' + r;
                const placeAnim = this.placeAnims.get(k);
                let scale = 1;
                let alpha = 1;
                if (placeAnim) {
                    const t = (now - placeAnim.start) / 180;
                    if (t < 0) { scale = 0; alpha = 0; }
                    else if (t < 1) {
                        scale = easeOutBack(t);
                        alpha = Math.min(1, t * 1.3);
                    } else {
                        this.placeAnims.delete(k);
                    }
                }
                this.drawBlock(ctx, c * cell, r * cell, cell, v, { scale, alpha });
            }
        }

        // Анимации очистки (поверх, даже после того как клетки уже пусты).
        for (const [k, anim] of this.clearAnims) {
            const [x, y] = k.split(',').map(Number);
            const t = (now - anim.start) / 420;
            if (t >= 1) { this.clearAnims.delete(k); continue; }

            const scale = 1 + t * 0.3;
            const alpha = 1 - t;
            this.drawBlock(ctx, x * cell, y * cell, cell, anim.color, { scale, alpha });

            // Лёгкая вспышка.
            const flashA = (1 - t) * 0.7;
            ctx.save();
            ctx.globalAlpha = flashA;
            ctx.fillStyle = '#ffffff';
            const cx = x * cell + cell / 2;
            const cy = y * cell + cell / 2;
            const rr = cell * (0.55 + t * 0.6);
            ctx.beginPath();
            ctx.arc(cx, cy, rr, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    drawGrid(ctx, size, cell) {
        // Сетка из мягких ячеек.
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                const x = c * cell;
                const y = r * cell;
                const pad = cell * 0.04;
                ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
                roundRect(ctx, x + pad, y + pad, cell - pad * 2, cell - pad * 2, cell * 0.12);
                ctx.fill();
            }
        }
    }

    drawPreview(ctx, cell, preview) {
        const { cells, color, valid } = preview;
        ctx.save();
        if (valid) {
            // Подсказка всей строки/колонки, если размещение её закроет — рисуется в main через preview.fullLines.
            if (preview.fullLines) {
                for (const row of preview.fullLines.rows) {
                    const y = row * cell;
                    const grad = ctx.createLinearGradient(0, y, this.canvas.width, y);
                    grad.addColorStop(0, 'rgba(255, 209, 102, 0.0)');
                    grad.addColorStop(0.5, 'rgba(255, 209, 102, 0.28)');
                    grad.addColorStop(1, 'rgba(255, 209, 102, 0.0)');
                    ctx.fillStyle = grad;
                    ctx.fillRect(0, y, this.canvas.width, cell);
                }
                for (const col of preview.fullLines.cols) {
                    const x = col * cell;
                    const grad = ctx.createLinearGradient(x, 0, x, this.canvas.height);
                    grad.addColorStop(0, 'rgba(255, 209, 102, 0.0)');
                    grad.addColorStop(0.5, 'rgba(255, 209, 102, 0.28)');
                    grad.addColorStop(1, 'rgba(255, 209, 102, 0.0)');
                    ctx.fillStyle = grad;
                    ctx.fillRect(x, 0, cell, this.canvas.height);
                }
            }
            ctx.globalAlpha = 0.45;
            for (const [x, y] of cells) {
                this.drawBlock(ctx, x * cell, y * cell, cell, color, { scale: 0.9, alpha: 0.6 });
            }
        } else {
            ctx.globalAlpha = 0.35;
            for (const [x, y] of cells) {
                ctx.fillStyle = 'rgba(255, 80, 110, 0.4)';
                const pad = cell * 0.08;
                roundRect(ctx, x * cell + pad, y * cell + pad, cell - pad * 2, cell - pad * 2, cell * 0.18);
                ctx.fill();
            }
        }
        ctx.restore();
    }

    drawBlock(ctx, x, y, size, colorIdx, opts = {}) {
        const scale = opts.scale ?? 1;
        const alpha = opts.alpha ?? 1;
        const pad = size * 0.08;
        const bx = x + pad;
        const by = y + pad;
        const bs = size - pad * 2;

        ctx.save();
        ctx.globalAlpha = alpha;
        if (scale !== 1) {
            ctx.translate(x + size / 2, y + size / 2);
            ctx.scale(scale, scale);
            ctx.translate(-(x + size / 2), -(y + size / 2));
        }

        const base = PALETTE[colorIdx] || '#ffffff';
        const lighter = shade(base, 22);
        const darker = shade(base, -24);

        // Мягкая тень.
        ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
        ctx.shadowBlur = size * 0.18;
        ctx.shadowOffsetY = size * 0.06;

        // Основная плитка с градиентом.
        const grad = ctx.createLinearGradient(bx, by, bx, by + bs);
        grad.addColorStop(0, lighter);
        grad.addColorStop(1, darker);
        ctx.fillStyle = grad;
        roundRect(ctx, bx, by, bs, bs, bs * 0.22);
        ctx.fill();

        // Убираем тень для последующих штрихов.
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        // Верхний блик.
        const glossPad = bs * 0.16;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        roundRect(ctx, bx + glossPad, by + glossPad * 0.6, bs - glossPad * 2, bs * 0.28, bs * 0.16);
        ctx.fill();

        // Тонкая внутренняя обводка.
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = Math.max(1, size * 0.02);
        roundRect(ctx, bx + 1, by + 1, bs - 2, bs - 2, bs * 0.2);
        ctx.stroke();

        ctx.restore();
    }
}

// Отрисовка фигуры-превью в отдельном canvas (для лотка и drag-ghost).
export function drawShapeToCanvas(canvas, shape, cellPx, opts = {}) {
    const ctx = canvas.getContext('2d');
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const bounds = shapeBoundsLocal(shape);
    const w = bounds.w * cellPx;
    const h = bounds.h * cellPx;

    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, w, h);

    const renderer = new _ShapeHelper();
    for (const [c, r] of shape.cells) {
        renderer.drawBlockRaw(ctx, c * cellPx, r * cellPx, cellPx, shape.color, {
            alpha: opts.alpha ?? 1,
        });
    }
}

function shapeBoundsLocal(shape) {
    let w = 0, h = 0;
    for (const [c, r] of shape.cells) {
        if (c + 1 > w) w = c + 1;
        if (r + 1 > h) h = r + 1;
    }
    return { w, h };
}

// Мини-класс чтобы переиспользовать ту же отрисовку блока, но без остальной доски.
class _ShapeHelper {
    drawBlockRaw(ctx, x, y, size, colorIdx, opts = {}) {
        const alpha = opts.alpha ?? 1;
        const pad = size * 0.08;
        const bx = x + pad;
        const by = y + pad;
        const bs = size - pad * 2;

        ctx.save();
        ctx.globalAlpha = alpha;

        const base = PALETTE[colorIdx] || '#ffffff';
        const lighter = shade(base, 22);
        const darker = shade(base, -24);

        ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
        ctx.shadowBlur = size * 0.18;
        ctx.shadowOffsetY = size * 0.05;

        const grad = ctx.createLinearGradient(bx, by, bx, by + bs);
        grad.addColorStop(0, lighter);
        grad.addColorStop(1, darker);
        ctx.fillStyle = grad;
        roundRect(ctx, bx, by, bs, bs, bs * 0.22);
        ctx.fill();

        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        const glossPad = bs * 0.16;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.33)';
        roundRect(ctx, bx + glossPad, by + glossPad * 0.6, bs - glossPad * 2, bs * 0.28, bs * 0.16);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = Math.max(1, size * 0.02);
        roundRect(ctx, bx + 1, by + 1, bs - 2, bs - 2, bs * 0.2);
        ctx.stroke();

        ctx.restore();
    }
}

function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
}

// Осветляет / затемняет HEX-цвет на процент.
function shade(hex, percent) {
    const c = hex.replace('#', '');
    const num = parseInt(c, 16);
    let r = (num >> 16) & 255;
    let g = (num >> 8) & 255;
    let b = num & 255;
    const adj = (v) => Math.max(0, Math.min(255, Math.round(v + (percent / 100) * 255)));
    r = adj(r); g = adj(g); b = adj(b);
    return `rgb(${r}, ${g}, ${b})`;
}

function easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
