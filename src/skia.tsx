import React, { useMemo } from 'react'
import {
  AlphaType,
  BlendMode,
  ClipOp,
  ColorType,
  FilterMode,
  MipmapMode,
  Picture,
  Skia,
  TileMode,
  VertexMode,
  createPicture,
  type SkCanvas,
  type SkImage,
  type SkPaint,
} from 'react-native-skia'
import {
  useFrameCallback,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated'
import type { Camera, ParticleSystem } from './specs/ParticleSystem.nitro'

/** Several pictures in an image, left to right, then down: the frames of an animation, played once along the life. */
export interface SpriteSheet {
  image: SkImage
  columns: number
  rows: number
  /** Not an animation: each particle takes one picture, of as many as its effect's `variants`. */
  random?: boolean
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

/** What each particle looks like. An image is multiplied by its colour. */
export type Sprite = 'circle' | 'soft' | 'square' | SkImage | SpriteSheet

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
}

const LIVES = 256
const FLOATS = 12 // a particle's: 6 corners of x, y
const LONGEST_FRAME = 0.1 // seconds; after a pause, the time that passed is not simulated

// How much of the particle's colour there is at `uv`, from 0 to 1 across.
const SPRITES = {
  circle: 'half4(1 - smoothstep(0.86, 1.0, length(uv * 2 - 1)))',
  soft: 'half4(pow(max(1 - length(uv * 2 - 1), 0), 2))',
  square: 'half4(1)',
  image: 'picture(chosen, life / 256, uv)',
}

// `size` is a frame's; half a pixel in, so that its neighbours do not show.
const PICTURE = `
  uniform shader sprite;
  uniform float2 size;
  uniform float2 grid;
  uniform float random;
  half4 picture(float chosen, float life, float2 uv) {
    float frame = random > 0 ? chosen : floor(life * grid.x * grid.y);
    float2 place = float2(mod(frame, grid.x), floor(frame / grid.x));
    return sprite.eval(place * size + clamp(uv * size, float2(0.5), size - 0.5));
  }`

function particleShader(kind: keyof typeof SPRITES) {
  const image = kind === 'image'
  const effect = Skia.RuntimeEffect.Make(`
    uniform shader colors;
    uniform float shine;
    ${image ? PICTURE : ''}
    half4 main(float2 corner) {
      float2 cell = floor(corner / 2);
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

function particlePaint(
  system: ParticleSystem,
  sprite: Sprite,
  additive: boolean,
  shine: number
) {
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
  const clamp = TileMode.Clamp
  const children = [
    colors.makeShaderOptions(clamp, clamp, FilterMode.Nearest, MipmapMode.None),
  ]
  const uniforms = [shine]
  if (typeof sprite !== 'string') {
    const sheet: SpriteSheet =
      'image' in sprite ? sprite : { image: sprite, columns: 1, rows: 1 }
    const { image, columns, rows, random = false } = sheet
    children.push(
      image.makeShaderOptions(clamp, clamp, FilterMode.Linear, MipmapMode.None)
    )
    uniforms.push(
      image.width() / columns,
      image.height() / rows,
      columns,
      rows,
      random ? 1 : 0
    )
  }
  const kind = typeof sprite === 'string' ? sprite : 'image'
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
  paint: SkPaint,
  dt: number,
  camera?: Camera
) {
  'worklet'
  const count = system.updateTriangles(dt, camera)
  return createPicture((canvas) => {
    if (count === 0) {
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

/** Runs a system and draws it in a Skia `<Canvas>`, all on the UI thread. */
export function Particles({
  system,
  sprite = 'circle',
  additive = false,
  shine = 0,
  camera,
}: ParticlesProps) {
  const paint = useMemo(
    () => particlePaint(system, sprite, additive, shine),
    [system, sprite, additive, shine]
  )
  const empty = useMemo(() => createPicture(() => {}), [])
  const picture = useSharedValue(empty)
  useFrameCallback(({ timeSincePreviousFrame }) => {
    const dt = Math.min((timeSincePreviousFrame ?? 0) / 1000, LONGEST_FRAME)
    picture.value = drawFrame(system, paint, dt, camera?.value)
  })
  return <Picture picture={picture} />
}
