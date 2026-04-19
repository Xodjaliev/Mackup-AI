// Каталог фигур для Block Blast.
// Каждая фигура — массив координат [col, row] относительно своей левой-верхней ячейки.
// Цвет кодируется индексом палитры (см. renderer.js).

export const PALETTE = [
    '#ff6b9a', // 0 розовый
    '#ffd166', // 1 жёлтый
    '#5dd39e', // 2 зелёный
    '#60a5fa', // 3 голубой
    '#a78bfa', // 4 фиолетовый
    '#f97373', // 5 красный
    '#34d4cf', // 6 бирюзовый
    '#ff9f43', // 7 оранжевый
];

// Вспомогательная функция: превращает матрицу 0/1 в массив координат ячеек.
function fromMatrix(rows) {
    const cells = [];
    for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < rows[r].length; c++) {
            if (rows[r][c]) cells.push([c, r]);
        }
    }
    return cells;
}

// Библиотека фигур — классика блочных головоломок.
export const SHAPES = [
    // Одиночный блок
    { cells: fromMatrix([[1]]), color: 1 },

    // Линии 2-5
    { cells: fromMatrix([[1, 1]]), color: 3 },
    { cells: fromMatrix([[1, 1, 1]]), color: 3 },
    { cells: fromMatrix([[1, 1, 1, 1]]), color: 3 },
    { cells: fromMatrix([[1, 1, 1, 1, 1]]), color: 3 },
    { cells: fromMatrix([[1], [1]]), color: 3 },
    { cells: fromMatrix([[1], [1], [1]]), color: 3 },
    { cells: fromMatrix([[1], [1], [1], [1]]), color: 3 },
    { cells: fromMatrix([[1], [1], [1], [1], [1]]), color: 3 },

    // Квадраты
    { cells: fromMatrix([[1, 1], [1, 1]]), color: 1 },
    { cells: fromMatrix([[1, 1, 1], [1, 1, 1], [1, 1, 1]]), color: 5 },

    // L-формы (4 поворота)
    { cells: fromMatrix([[1, 0], [1, 0], [1, 1]]), color: 7 },
    { cells: fromMatrix([[1, 1, 1], [1, 0, 0]]), color: 7 },
    { cells: fromMatrix([[1, 1], [0, 1], [0, 1]]), color: 7 },
    { cells: fromMatrix([[0, 0, 1], [1, 1, 1]]), color: 7 },

    // J-формы
    { cells: fromMatrix([[0, 1], [0, 1], [1, 1]]), color: 4 },
    { cells: fromMatrix([[1, 0, 0], [1, 1, 1]]), color: 4 },
    { cells: fromMatrix([[1, 1], [1, 0], [1, 0]]), color: 4 },
    { cells: fromMatrix([[1, 1, 1], [0, 0, 1]]), color: 4 },

    // S / Z
    { cells: fromMatrix([[0, 1, 1], [1, 1, 0]]), color: 2 },
    { cells: fromMatrix([[1, 0], [1, 1], [0, 1]]), color: 2 },
    { cells: fromMatrix([[1, 1, 0], [0, 1, 1]]), color: 0 },
    { cells: fromMatrix([[0, 1], [1, 1], [1, 0]]), color: 0 },

    // T
    { cells: fromMatrix([[1, 1, 1], [0, 1, 0]]), color: 6 },
    { cells: fromMatrix([[0, 1], [1, 1], [0, 1]]), color: 6 },
    { cells: fromMatrix([[0, 1, 0], [1, 1, 1]]), color: 6 },
    { cells: fromMatrix([[1, 0], [1, 1], [1, 0]]), color: 6 },

    // Маленькие угловые (2x2 минус 1)
    { cells: fromMatrix([[1, 1], [1, 0]]), color: 7 },
    { cells: fromMatrix([[1, 1], [0, 1]]), color: 7 },
    { cells: fromMatrix([[1, 0], [1, 1]]), color: 7 },
    { cells: fromMatrix([[0, 1], [1, 1]]), color: 7 },

    // Диагональ
    { cells: fromMatrix([[1, 0], [0, 1]]), color: 5 },
    { cells: fromMatrix([[0, 1], [1, 0]]), color: 5 },
];

// Возвращает габариты фигуры в ячейках.
export function shapeBounds(shape) {
    let w = 0, h = 0;
    for (const [c, r] of shape.cells) {
        if (c + 1 > w) w = c + 1;
        if (r + 1 > h) h = r + 1;
    }
    return { w, h };
}

// Создаёт случайную фигуру (неглубокая копия, чтобы не мутировать каталог).
export function randomShape() {
    const base = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    return {
        cells: base.cells.map(([c, r]) => [c, r]),
        color: base.color,
    };
}
