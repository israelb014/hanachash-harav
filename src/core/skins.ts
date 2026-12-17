export type SkinId = 'classic' | 'gold' | 'tiger' | 'robot' | 'dragon' | 'rainbow';
export interface SkinDef {
  id: SkinId; name: string; price: number;
  main: number; stripe: number; belly: number;
  pattern: 'band' | 'spots' | 'ring' | 'scales';
  shine: number; // phong shininess (0 = matte)
  glowStripe?: boolean; // stripe drawn emissive (robot lights)
  extra?: 'sparkle' | 'ears' | 'visor' | 'horns';
  rainbow?: boolean;
  eye: number;
}
export const SKINS: SkinDef[] = [
  { id: 'classic', name: 'ירוק קלאסי', price: 0, main: 0x6cbf45, stripe: 0x2f7a2a, belly: 0xe3eda6, pattern: 'band', shine: 0, eye: 0x1d2a1a },
  { id: 'gold', name: 'זהב', price: 1000, main: 0xf3c234, stripe: 0xc08a1c, belly: 0xffe58a, pattern: 'scales', shine: 60, extra: 'sparkle', eye: 0x3a2508 },
  { id: 'tiger', name: 'נמר', price: 1500, main: 0xf0a73a, stripe: 0x3b2413, belly: 0xf7e7c2, pattern: 'spots', shine: 0, extra: 'ears', eye: 0x2a1a0a },
  { id: 'robot', name: 'רובוט', price: 2000, main: 0xb9c6d2, stripe: 0x3fe0ff, belly: 0x5d6b78, pattern: 'ring', shine: 80, glowStripe: true, extra: 'visor', eye: 0x3fe0ff },
  { id: 'dragon', name: 'דרקון', price: 2500, main: 0x2b2529, stripe: 0xc8342c, belly: 0xd95a3a, pattern: 'band', shine: 20, extra: 'horns', eye: 0xffb020 },
  { id: 'rainbow', name: 'קשת', price: 3000, main: 0xffffff, stripe: 0xd8d8d8, belly: 0xffffff, pattern: 'scales', shine: 30, rainbow: true, eye: 0x1a1a2a },
];
export const skin = (id: string): SkinDef => SKINS.find((s) => s.id === id) ?? SKINS[0];
