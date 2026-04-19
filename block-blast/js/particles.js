// Система частиц — вспышки при очистке линий.
// Рисует на отдельном FX-canvas поверх игрового поля.

import { PALETTE } from './shapes.js';

export class ParticleSystem {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.dpr = Math.max(1, window.devicePixelRatio || 1);
        this.particles = [];
        this.resize();
    }

    resize() {
        const rect = this.canvas.getBoundingClientRect();
        this.canvas.width = Math.floor(rect.width * this.dpr);
        this.canvas.height = Math.floor(rect.height * this.dpr);
    }

    burst(cellX, cellY, cellPx, colorIdx) {
        const count = 10;
        const cx = cellX + cellPx / 2;
        const cy = cellY + cellPx / 2;
        const color = PALETTE[colorIdx] || '#ffffff';
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = (0.6 + Math.random() * 1.2) * cellPx * 0.08;
            this.particles.push({
                x: cx,
                y: cy,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - cellPx * 0.02,
                life: 1,
                decay: 0.02 + Math.random() * 0.02,
                size: cellPx * (0.08 + Math.random() * 0.12),
                color,
            });
        }
    }

    update() {
        for (const p of this.particles) {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.35; // гравитация
            p.vx *= 0.98;
            p.life -= p.decay;
        }
        this.particles = this.particles.filter((p) => p.life > 0);
    }

    draw() {
        const ctx = this.ctx;
        ctx.save();
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.clearRect(0, 0, this.canvas.width / this.dpr, this.canvas.height / this.dpr);
        for (const p of this.particles) {
            ctx.globalAlpha = Math.max(0, p.life);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    get isActive() { return this.particles.length > 0; }
}
