import { describe, expect, it } from 'vitest';
import { canvasTexture } from '../src/view/canvasTexture';

/** Like a real canvas: sizes are whole numbers, and setting one wipes the picture. */
class FakeCanvas {
  wiped = false;
  constructor(
    private w: number,
    private h: number,
  ) {}
  get width(): number {
    return this.w;
  }
  set width(value: number) {
    this.w = Math.trunc(value);
    this.wiped = true;
  }
  get height(): number {
    return this.h;
  }
  set height(value: number) {
    this.h = Math.trunc(value);
    this.wiped = true;
  }
}

/** Screens in use: phones at 2.625, 2.75 and 2.8125, Windows at 125 % to 175 %. */
const RATIOS = [1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.625, 2.75, 2.8125, 3];

describe('canvasTexture', () => {
  it.each(RATIOS)('keeps the picture at every size on a %f screen', (ratio) => {
    const wiped: number[] = [];
    for (let side = 20; side <= 1200; side++) {
      const canvas = new FakeCanvas(side, side + 1);
      canvasTexture(canvas as unknown as HTMLCanvasElement, ratio);
      if (canvas.wiped || canvas.width !== side) wiped.push(side);
    }
    expect(wiped).toEqual([]);
  });

  it('shows the picture at its size in CSS pixels', () => {
    const texture = canvasTexture(new FakeCanvas(123, 246) as unknown as HTMLCanvasElement, 2.625);
    expect(texture.source.pixelWidth).toBe(123);
    expect(texture.source.pixelHeight).toBe(246);
    expect(texture.width).toBeCloseTo(123 / 2.625, 6);
    expect(texture.height).toBeCloseTo(246 / 2.625, 6);
  });
});
