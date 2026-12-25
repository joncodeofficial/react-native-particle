import {
  createSpriteSheet,
  type SpriteSheet,
} from 'react-native-particle/skia';
import {
  BlendMode,
  ClipOp,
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

const PUFF = 128;
const FRAMES = 24;
const HOLE_FROM = 0.6; // of its life

// A solid ball in two tones, lit from above and the right. At the end a hole eats it from the other side.
function drawPuff(canvas: SkCanvas, t: number, light: SkPaint, shade: SkPaint) {
  const middle = PUFF / 2;
  const radius = middle - 2;
  const ball = Skia.PathBuilder.Make()
    .addCircle(middle, middle, radius)
    .build();
  canvas.drawPath(ball, shade);
  canvas.save();
  canvas.clipPath(ball, ClipOp.Intersect, true);
  canvas.drawCircle(
    middle + radius * 0.26,
    middle - radius * 0.34,
    radius * 0.88,
    light,
  );
  canvas.restore();
  const eaten = (t - HOLE_FROM) / (1 - HOLE_FROM);
  if (eaten > 0) {
    const hole = fill('black');
    hole.setBlendMode(BlendMode.Clear);
    const away = radius * (1 - eaten);
    canvas.drawCircle(
      middle - away * 0.75,
      middle + away * 0.8,
      radius * eaten * 1.1,
      hole,
    );
  }
}

const puffs = (light: string, shade: string) =>
  createSpriteSheet(FRAMES, PUFF, (canvas, i) =>
    drawPuff(canvas, i / (FRAMES - 1), fill(light), fill(shade)),
  );

export const smokePuffs = puffs('#faf7ff', '#d1d1ed');
export const firePuffs = puffs('#ffffff', '#ffb38a');

function polygon(points: [x: number, y: number][]) {
  const path = Skia.PathBuilder.Make();
  points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  return path.close().build();
}

// A star of `count` points, each one longer or shorter.
export const flash = createSpriteSheet(1, 256, canvas => {
  const count = 11;
  const star = polygon(
    Array.from({ length: count * 2 }, (_, i) => {
      const far = i % 2 ? 58 : 98 + (i % 3) * 14;
      const angle = (i * Math.PI) / count;
      return [128 + Math.cos(angle) * far, 128 + Math.sin(angle) * far];
    }),
  );
  canvas.drawPath(star, fill('white'));
});

// Flat pieces with a dark rim and a lighter band on a side.
const CHUNKS: [x: number, y: number][][] = [
  [
    [8, 14],
    [50, 6],
    [58, 44],
    [20, 58],
  ],
  [
    [6, 30],
    [34, 6],
    [58, 52],
  ],
  [
    [10, 20],
    [54, 14],
    [56, 40],
    [12, 48],
  ],
];
export const chunks: SpriteSheet = {
  ...createSpriteSheet(CHUNKS.length, 64, (canvas, i) => {
    const piece = polygon(CHUNKS[i] ?? []);
    canvas.drawPath(piece, fill('#c8c8c8'));
    canvas.save();
    canvas.clipPath(piece, ClipOp.Intersect, true);
    canvas.drawRect(Skia.XYWHRect(0, 0, 64, 24), fill('white'));
    const rim = fill('#5c5c5c');
    rim.setStyle(PaintStyle.Stroke);
    rim.setStrokeWidth(13);
    canvas.drawPath(piece, rim);
    canvas.restore();
  }),
  random: true,
};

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

const star = polygon(
  Array.from({ length: 10 }, (_, i) => {
    const far = i % 2 ? 12 : 28;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    return [SIDE / 2 + Math.cos(angle) * far, SIDE / 2 + Math.sin(angle) * far];
  }),
);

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
  (canvas: SkCanvas) => canvas.drawPath(star, paper),
  streamer,
];

/** Pieces of paper, for an effect with this many `variants`. */
export const PAPERS = SHAPES.length;
export const papers: SpriteSheet = {
  ...createSpriteSheet(PAPERS, SIDE, (canvas, i) => SHAPES[i]?.(canvas)),
  random: true,
};
