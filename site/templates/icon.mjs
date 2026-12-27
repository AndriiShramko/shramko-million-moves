// The sign of the game: four squares on a sheet of 20 by 20. The favicon is made of it, and the square picture that lists of connectors ask for.
import { deflateSync } from 'node:zlib';

const SQUARES = [[1, 1, '#d8481f'], [11, 11, '#79b84a'], [11, 1, '#ffd23f'], [1, 11, '#6b4a2f']], SIDE = 8, GROUND = '#f3e6cf';

export const favicon = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">${SQUARES.map(([x, y, c]) => `<path fill="${c}" d="M${x} ${y}h${SIDE}v${SIDE}${x === 1 ? 'H1' : `h-${SIDE}`}z"/>`).join('')}</svg>\n`;

const crc = (b) => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
const part = (name, data) => { const b = Buffer.concat([Buffer.from(name), data]), n = Buffer.alloc(4), e = Buffer.alloc(4); n.writeUInt32BE(data.length); e.writeUInt32BE(crc(b)); return Buffer.concat([n, b, e]); };
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

// a PNG of size by size points. The ground is filled: a list may be light or dark, and one of the squares is as dark as a dark list
export function icon(size) {
    const edge = Math.round(size * 0.11), step = (size - 2 * edge) / 20, rows = [];
    for (let y = 0; y < size; y++) {
        const row = [0];
        for (let x = 0; x < size; x++) {
            const u = (x + 0.5 - edge) / step, v = (y + 0.5 - edge) / step, s = SQUARES.find(([a, b]) => u >= a && u < a + SIDE && v >= b && v < b + SIDE);
            row.push(...rgb(s ? s[2] : GROUND));
        }
        rows.push(Buffer.from(row));
    }
    const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head.set([8, 2, 0, 0, 0], 8);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(Buffer.concat(rows), { level: 9 })), part('IEND', Buffer.alloc(0))]);
}
