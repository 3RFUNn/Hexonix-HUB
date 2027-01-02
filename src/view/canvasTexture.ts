import { CanvasSource, Texture } from 'pixi.js';

/**
 * Shows a finished canvas as a picture. `resolution` is how many of its pixels make one CSS pixel.
 *
 * Never hand `resolution` to the CanvasSource itself: it divides and multiplies the size by it, and on
 * screens like 2.625 that gives 122.99999999999999 instead of 123. PixiJS then "corrects" the canvas
 * size, which wipes the picture. Set afterwards, the resolution leaves the canvas alone.
 */
export const canvasTexture = (canvas: HTMLCanvasElement, resolution = 1): Texture => {
  const source = new CanvasSource({ resource: canvas });
  source.resolution = resolution;
  return new Texture({ source });
};
