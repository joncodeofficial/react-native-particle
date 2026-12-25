import React, { useMemo } from 'react'
import {
  AlphaType,
  BlendMode,
  ClipOp,
  ColorType,
  FilterMode,
  MipmapMode,
  Picture as SkiaPicture,
  Skia,
  TileMode,
  VertexMode,
  createPicture,
  useImage,
  type SkCanvas,
  type SkImage,
  type SkPaint,
} from 'react-native-skia'
import {
  useFrameCallback,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated'
import { isWorkletFunction, scheduleOnRN } from 'react-native-worklets'
import type {
  Camera,
  ParticleEvent,
  ParticleSystem,
} from './specs/ParticleSystem.nitro'

/** `require('./coin.png')`, `{ uri }` or an image already loaded. Nothing is drawn until it loads. */
export type Picture = number | { uri: string } | SkImage

/** Several pictures in an image, left to right, then down: the frames of an animation, played once along the life. */
export interface SpriteSheet {
  image: Picture
  columns: number
  rows: number
  /** Not an animation: each particle takes one picture, of as many as its effect's `variants`. */
  random?: boolean
}

/**
 * Its proportions: the longer side is the particle's size. With the effect's `stretch`, `width` goes along its way:
 * `{ width: 5, height: 1 }` is a line.
 */
export interface Rectangle {
  width: number
  height: number
}

/** Draws a sheet: `draw` is called for each picture, from 0, in a square of `side` pixels. */
export function createSpriteSheet(
  count: number,
  side: number,
  draw: (canvas: SkCanvas, index: number) => void
): SpriteSheet {
  const columns = Math.ceil(Math.sqrt(count))
  const rows = Math.ceil(count / columns)
  const surface = Skia.Surface.MakeRaster(columns * side, rows * side)
  const canvas = surface.getCanvas()
  for (let i = 0; i < count; i++) {
    canvas.save()
    canvas.translate((i % columns) * side, Math.floor(i / columns) * side)
    canvas.clipRect(Skia.XYWHRect(0, 0, side, side), ClipOp.Intersect, true)
    draw(canvas, i)
    canvas.restore()
  }
  return { image: surface.makeImageSnapshot(), columns, rows }
}

/**
 * What each particle looks like. An image is multiplied by its colour, and its longer side is the particle's size.
 */
export type Sprite =
  'circle' | 'soft' | 'square' | Rectangle | Picture | SpriteSheet

export interface ParticlesProps {
  system: ParticleSystem
  /** `'circle'` unless told. */
  sprite?: Sprite
  /** Adds up its light: fire, sparks. */
  additive?: boolean
  /** The light on particles that tumble, from 0 (none, unless told) to 1: shade, and a flash as they face it. */
  shine?: number
  /** For 3D effects. */
  camera?: SharedValue<Camera>
  /** At most once a frame, if some have been born: a rocket's launch. On the JS thread, or on the UI thread if it is a worklet. */
  onBirth?: (event: ParticleEvent) => void
  /** The same, if some have died: a pop. */
  onDeath?: (event: ParticleEvent) => void
  /** The same, if some have landed on one of the effect's `grounds`: `speed` is how hard. */
  onTouch?: (event: ParticleEvent) => void
}

const LIVES = 256
const FLOATS = 12 // a particle's: 6 corners of x, y
const LONGEST_FRAME = 0.1 // seconds; after a pause, the time that passed is not simulated

// How much of the particle's colour there is at `uv`, from 0 to 1 across.
const SPRITES = {
  circle: 'half4(1 - smoothstep(0.86, 1.0, length(uv * 2 - 1)))',
  soft: 'half4(pow(max(1 - length(uv * 2 - 1), 0), 2))',
  square: 'half4(1)',
  rectangle: 'half4(rectangle(uv))',
  image: 'picture(chosen, life / 256, uv)',
}

// `size` is a frame's, fitted in the particle; half a pixel in, so that its neighbours do not show.
const PICTURE = `
  uniform shader sprite;
  uniform float2 size;
  uniform float2 grid;
  uniform float random;
  half4 picture(float chosen, float life, float2 uv) {
    float frame = random > 0 ? chosen : floor(life * grid.x * grid.y);
    float2 place = float2(mod(frame, grid.x), floor(frame / grid.x));
    float2 at = (uv - 0.5) * max(size.x, size.y) + size * 0.5;
    float2 inside = step(float2(0), at) * step(at, size);
    return sprite.eval(place * size + clamp(at, float2(0.5), size - 0.5)) * inside.x * inside.y;
  }`

// `sides` are shares of the particle. Smooth at the edge, or a thin one would look like a saw.
const RECTANGLE = `
  uniform float2 sides;
  float rectangle(float2 uv) {
    float2 inside = clamp((sides * 0.5 - abs(uv - 0.5)) / (0.1 * min(sides.x, sides.y)), 0, 1);
    return inside.x * inside.y;
  }`

const NEEDS: Partial<Record<keyof typeof SPRITES, string>> = {
  rectangle: RECTANGLE,
  image: PICTURE,
}

function particleShader(kind: keyof typeof SPRITES) {
  const effect = Skia.RuntimeEffect.Make(`
    uniform shader colors;
    uniform float shine;
    ${NEEDS[kind] ?? ''}
    half4 main(float2 corner) {
      // Half a unit of room on each side: at the edge, uv goes a bit past 0 and 1 and must not jump to another cell.
      float2 cell = floor((corner + 0.5) / 2);
      float2 uv = corner - cell * 2;
      // The engine packs these: see corners in the spec.
      float chosen = floor(cell.x / 16);
      float lit = floor(cell.y / 256);
      float life = cell.y - lit * 256;
      half4 color = colors.eval(float2(life, cell.x - chosen * 16) + 0.5) * ${SPRITES[kind]};
      lit /= 31;
      color.rgb = color.rgb * (1 - shine * 0.35 * (1 - lit)) + color.a * shine * 0.7 * pow(lit, 24);
      return min(color, color.a);
    }`)
  if (!effect) {
    throw new Error('react-native-particle: Skia did not take the shader')
  }
  return effect
}

// An SkImage has a width too, but it is a function.
function isRectangle(sprite: Sprite): sprite is Rectangle {
  return (
    typeof sprite === 'object' &&
    'width' in sprite &&
    typeof sprite.width === 'number'
  )
}

// The picture of a sprite, on its own or in a sheet, and what it takes to load it.
function pictureOf(sprite: Sprite) {
  if (typeof sprite === 'string' || isRectangle(sprite)) {
    return null
  }
  const sheet: SpriteSheet =
    typeof sprite === 'object' && 'columns' in sprite
      ? sprite
      : { image: sprite, columns: 1, rows: 1 }
  const { image } = sheet
  if (typeof image === 'number') {
    return { sheet, source: image }
  }
  return 'uri' in image
    ? { sheet, source: image.uri }
    : { sheet, source: null, loaded: image }
}

function useSpriteImage(sprite: Sprite): SkImage | null {
  const picture = pictureOf(sprite)
  const image = useImage(picture?.source)
  return picture?.loaded ?? image
}

function colorShader(system: ParticleSystem) {
  const table = new Uint8Array(system.colorTable)
  const colors = Skia.Image.MakeRaster(
    {
      width: LIVES,
      height: table.length / 4 / LIVES,
      colorType: ColorType.RGBA_8888,
      alphaType: AlphaType.Unpremul,
    },
    Skia.Data.fromBytes(table),
    LIVES * 4
  )
  const { Clamp } = TileMode
  return colors.makeShaderOptions(
    Clamp,
    Clamp,
    FilterMode.Nearest,
    MipmapMode.None
  )
}

// Null while its image loads.
function particlePaint(
  system: ParticleSystem,
  sprite: Sprite,
  image: SkImage | null,
  additive: boolean,
  shine: number
): SkPaint | null {
  const sheet = pictureOf(sprite)?.sheet
  const children = [colorShader(system)]
  const uniforms = [shine]
  if (isRectangle(sprite)) {
    const longer = Math.max(sprite.width, sprite.height)
    uniforms.push(sprite.width / longer, sprite.height / longer)
  }
  if (sheet) {
    if (!image) {
      return null
    }
    const { columns, rows, random = false } = sheet
    const { Clamp } = TileMode
    // With mipmaps, or a large image would flicker in small particles.
    children.push(
      image
        .makeTextureImage({ mipmapped: true })
        .makeShaderOptions(Clamp, Clamp, FilterMode.Linear, MipmapMode.Linear)
    )
    uniforms.push(
      image.width() / columns,
      image.height() / rows,
      columns,
      rows,
      random ? 1 : 0
    )
  }
  const kind =
    typeof sprite === 'string'
      ? sprite
      : isRectangle(sprite)
        ? 'rectangle'
        : 'image'
  const paint = Skia.Paint()
  paint.setShader(
    particleShader(kind).makeShaderWithChildren(uniforms, children)
  )
  if (additive) {
    paint.setBlendMode(BlendMode.Plus)
  }
  return paint
}

function drawFrame(
  system: ParticleSystem,
  paint: SkPaint | null,
  dt: number,
  camera?: Camera
) {
  'worklet'
  const count = system.updateTriangles(dt, camera)
  return createPicture((canvas) => {
    if (count === 0 || !paint) {
      return
    }
    const vertices = Skia.MakeVertices(
      VertexMode.Triangles,
      new Float32Array(system.positions, 0, count * FLOATS),
      new Float32Array(system.corners, 0, count * FLOATS)
    )
    canvas.drawVertices(vertices, BlendMode.SrcOver, paint)
    vertices.dispose()
  })
}

function tell(
  listener: ((event: ParticleEvent) => void) | undefined,
  event: ParticleEvent
) {
  'worklet'
  if (!listener || event.count === 0) {
    return
  }
  if (isWorkletFunction(listener)) {
    listener(event)
  } else {
    scheduleOnRN(listener, event)
  }
}

/** Runs a system and draws it in a Skia `<Canvas>`, all on the UI thread. */
export function Particles({
  system,
  sprite = 'circle',
  additive = false,
  shine = 0,
  camera,
  onBirth,
  onDeath,
  onTouch,
}: ParticlesProps) {
  const image = useSpriteImage(sprite)
  const paint = useMemo(
    () => particlePaint(system, sprite, image, additive, shine),
    [system, sprite, image, additive, shine]
  )
  const empty = useMemo(() => createPicture(() => {}), [])
  const picture = useSharedValue(empty)
  useFrameCallback(({ timeSincePreviousFrame }) => {
    const dt = Math.min((timeSincePreviousFrame ?? 0) / 1000, LONGEST_FRAME)
    picture.value = drawFrame(system, paint, dt, camera?.value)
    if (onBirth || onDeath || onTouch) {
      const { births, deaths, touches } = system.takeEvents()
      tell(onBirth, births)
      tell(onDeath, deaths)
      tell(onTouch, touches)
    }
  })
  return <SkiaPicture picture={picture} />
}
