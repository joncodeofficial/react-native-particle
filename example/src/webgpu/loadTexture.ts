import { AlphaType, ColorType, loadImage } from 'react-native-skia';
import type { TgpuRoot } from 'typegpu';

// Down to an eighth: the smallest ones would blur the outline into a square.
const MIPS = 4;

/** An image as a texture, with mipmaps. Skia reads it: it finds `require`d files in release builds too. */
export async function loadTexture(root: TgpuRoot, source: number) {
  const image = await loadImage(source);
  if (!image) {
    throw new Error('No image');
  }
  const size = [image.width(), image.height()] as const;
  const pixels = (await image.readPixels(0, 0, {
    width: size[0],
    height: size[1],
    colorType: ColorType.RGBA_8888,
    alphaType: AlphaType.Unpremul,
  })) as Uint8Array;
  const texture = root
    .createTexture({
      size: [...size],
      format: 'rgba8unorm',
      mipLevelCount: MIPS,
    })
    .$usage('sampled', 'render');
  texture.write(pixels);
  texture.generateMipmaps();
  return texture;
}
