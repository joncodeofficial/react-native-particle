import {
  createSpriteSheet,
  type SpriteSheet,
} from 'react-native-particle/skia';
import {
  PaintStyle,
  Skia,
  StrokeCap,
  type SkCanvas,
  type SkPaint,
} from 'react-native-skia';

// Drawn here, to need no files.

function fill(color: string): SkPaint {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(color));
  return paint;
}

const BALL = 128;
const FRAMES = 16;

// A ball of puffs that opens and thins out, `t` from 0 to 1.
function drawBall(canvas: SkCanvas, t: number) {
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
      const far = BALL * 0.22 * open * (0.5 + (i % 3) * 0.25);
      const puff = BALL * 0.16 * size * (0.5 + open) * (1 - t ** 3);
      canvas.drawCircle(
        BALL / 2 + Math.cos(angle) * far,
        BALL / 2 + Math.sin(angle) * far,
        puff,
        paint,
      );
    }
  }
}

export const explosion = createSpriteSheet(FRAMES, BALL, (canvas, i) =>
  drawBall(canvas, i / (FRAMES - 1)),
);

const SIDE = 64;
const paper = fill('white');

function strip(width: number, height: number, radius = 2) {
  const rect = Skia.XYWHRect(
    (SIDE - width) / 2,
    (SIDE - height) / 2,
    width,
    height,
  );
  return (canvas: SkCanvas) =>
    canvas.drawRRect(Skia.RRectXY(rect, radius, radius), paper);
}

function star(canvas: SkCanvas) {
  const path = Skia.PathBuilder.Make();
  for (let i = 0; i < 10; i++) {
    const far = i % 2 ? 12 : 28;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const x = SIDE / 2 + Math.cos(angle) * far;
    const y = SIDE / 2 + Math.sin(angle) * far;
    if (i === 0) {
      path.moveTo(x, y);
    } else {
      path.lineTo(x, y);
    }
  }
  canvas.drawPath(path.close().build(), paper);
}

function streamer(canvas: SkCanvas) {
  const path = Skia.PathBuilder.Make().moveTo(8, 32);
  for (let x = 8; x < 56; x += 16) {
    path.cubicTo(x + 5, 12, x + 11, 52, x + 16, 32);
  }
  const line = paper.copy();
  line.setStyle(PaintStyle.Stroke);
  line.setStrokeWidth(7);
  line.setStrokeCap(StrokeCap.Round);
  canvas.drawPath(path.build(), line);
}

// White, for the tints. Strips are the most.
const SHAPES = [
  strip(30, 56),
  strip(30, 56),
  strip(40, 40),
  strip(16, 58),
  strip(46, 46, 23),
  star,
  streamer,
];

/** Pieces of paper, for an effect with this many `variants`. */
export const PAPERS = SHAPES.length;
export const papers: SpriteSheet = {
  ...createSpriteSheet(PAPERS, SIDE, (canvas, i) => SHAPES[i]?.(canvas)),
  random: true,
};
