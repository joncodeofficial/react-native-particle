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

function stroke(color: string, width: number) {
  const paint = fill(color);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(width);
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
    const rim = stroke('#5c5c5c', 13);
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

// Six arms, each with `twigs` pairs.
function crystal(twigs: number, reach: number) {
  const path = Skia.PathBuilder.Make();
  const middle = SIDE / 2;
  for (let arm = 0; arm < 6; arm++) {
    const angle = (arm * Math.PI) / 3;
    const at = (far: number, turn = 0, from = 0) =>
      [
        middle + Math.cos(angle) * from + Math.cos(angle + turn) * far,
        middle + Math.sin(angle) * from + Math.sin(angle + turn) * far,
      ] as const;
    path.moveTo(middle, middle).lineTo(...at(28));
    for (let i = 1; i <= twigs; i++) {
      const from = (28 * i) / (twigs + 0.6);
      const far = reach * (1.2 - i / (twigs + 1));
      path.moveTo(...at(far, Math.PI / 3, from));
      path.lineTo(...at(0, 0, from));
      path.lineTo(...at(far, -Math.PI / 3, from));
    }
  }
  return path.build();
}

const CRYSTALS = [crystal(2, 11), crystal(3, 9), crystal(1, 13)];
export const crystals: SpriteSheet = {
  ...createSpriteSheet(CRYSTALS.length, SIDE, (canvas, i) => {
    const line = paper.copy();
    line.setStyle(PaintStyle.Stroke);
    line.setStrokeWidth(3.4);
    line.setStrokeCap(StrokeCap.Round);
    canvas.drawPath(CRYSTALS[i]!, line);
  }),
  random: true,
};

/** Four puffs, with their light. */
export const smokeTexture: SpriteSheet = {
  image: require('../assets/smoke.png'),
  columns: 2,
  rows: 2,
  random: true,
};

const RIM = 96;

/** Almost clear, with a rim and two shines. */
export const bubble = createSpriteSheet(1, RIM, canvas => {
  const middle = RIM / 2;
  canvas.drawCircle(middle, middle, 43, fill('#9fdcff1c'));
  const rim = stroke('#bfeaffd0', 3);
  canvas.drawCircle(middle, middle, 43, rim);
  const inner = stroke('#c9a6ff50', 6);
  canvas.drawCircle(middle, middle, 38, inner);
  canvas.drawOval(Skia.XYWHRect(24, 18, 22, 13), fill('#ffffffe0'));
  canvas.drawCircle(68, 70, 4, fill('#ffffffa0'));
});

export const ring = createSpriteSheet(1, RIM, canvas => {
  const line = stroke('white', 7);
  canvas.drawCircle(RIM / 2, RIM / 2, 42, line);
});
