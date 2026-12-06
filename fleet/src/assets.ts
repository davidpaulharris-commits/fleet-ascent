// All game art lives in one packed file (src/assets/art.json): image name -> PNG data URI, plus sprite metadata.
// Regenerate with: python3 tools/gen_assets.py && python3 tools/pack_assets.py
import ART from './assets/art.json';

export const ASSETS: Record<string, string> = ART.images as Record<string, string>;
export const META = ART.meta as unknown as {
  ships: Record<string, { frame: number; len: number }>;
  static: Record<string, { size: number }>;
  rot: Record<string, { frame: number; n: number }>;
  maps: Record<string, { planets: { frame: number; n: number }[]; stars: [number, number, string, number][] }>;
};
