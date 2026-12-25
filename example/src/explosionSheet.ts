import { Skia, type SkCanvas, type SkPaint } from 'react-native-skia';
import type { SpriteSheet } from 'react-native-particle/skia';

const SIDE = 128;
const GRID = 4;
const FRAMES = GRID * GRID;

function fill(color: string): SkPaint {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(color));
  return paint;
}

// A ball of puffs that opens and thins out, `t` from 0 to 1.
function drawFrame(canvas: SkCanvas, t: number) {
  const layers = [
    { paint: fill('#2b2d42'), size: 1 },
    { paint: fill('#ff5a1f'), size: 0.86 - t * 0.5 },
    { paint: fill('#ffd166'), size: 0.66 - t * 0.75 },
    { paint: fill('#fffbe0'), size: 0.42 - t },
  ];
  const open = 1 - (1 - t) ** 3;
  for (const { paint, size } of layers) {
    for (let i = 0; i < 9 && size > 0; i++) {
      const angle = i * 2.4;
      const far = SIDE * 0.22 * open * (0.5 + (i % 3) * 0.25);
      const puff = SIDE * 0.16 * size * (0.5 + open) * (1 - t ** 3);
      canvas.drawCircle(
        Math.cos(angle) * far,
        Math.sin(angle) * far,
        puff,
        paint,
      );
    }
  }
}

/** Drawn here, to need no file. */
export function explosionSheet(): SpriteSheet {
  const surface = Skia.Surface.MakeRaster(SIDE * GRID, SIDE * GRID);
  const canvas = surface.getCanvas();
  for (let i = 0; i < FRAMES; i++) {
    canvas.save();
    canvas.translate(
      ((i % GRID) + 0.5) * SIDE,
      (Math.floor(i / GRID) + 0.5) * SIDE,
    );
    drawFrame(canvas, i / (FRAMES - 1));
    canvas.restore();
  }
  return { image: surface.makeImageSnapshot(), columns: GRID, rows: GRID };
}
