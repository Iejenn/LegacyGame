// What someone looks like: skin, eyes, hair, beard, glasses, shirt. Picked
// from a seed, so the same person always has the same face (on Spark and
// as their Wazzapp profile picture). Drawn by ui/Face.tsx.

import { genderOf } from './family';
import { personAge } from './people';
import { Rng } from './rng';
import { ageOn } from './age';
import type { GameState, Gender, Person } from './types';

export const SKINS = ['#f6d7c3', '#eec1a2', '#e0ac85', '#c68863', '#a86b48', '#8a5236', '#6b3e27', '#4e2c1c'];
export const HAIR_COLORS = ['#1f1a17', '#3b2a20', '#6a4630', '#8d3f22', '#c9a463', '#e3d3ad', '#b5532a'];
const GREY = '#a7a7a7';
export const EYE_COLORS = ['#5b3a1e', '#8a6a2f', '#4f7a3a', '#3c6fb0', '#6c7a86'];
export const SHIRTS = ['#3f7dd6', '#d6457a', '#2f9e6e', '#e0863a', '#7a5bd6', '#c0503a', '#e8e3d6', '#2b2f3a', '#1aa3a3', '#d9a531'];

export type HairStyle = 'short' | 'side' | 'buzz' | 'curly' | 'bald' | 'long' | 'bob' | 'bun' | 'ponytail' | 'afro' | 'locs';
const STYLES: Record<Gender, HairStyle[]> = {
  man: ['short', 'short', 'side', 'side', 'buzz', 'curly', 'bald', 'afro', 'locs', 'long'],
  woman: ['long', 'long', 'long', 'bob', 'bob', 'bun', 'ponytail', 'ponytail', 'curly', 'afro', 'locs'],
  nonbinary: ['short', 'side', 'bob', 'curly', 'buzz', 'long', 'afro', 'locs', 'bun'],
};

export interface Look {
  skin: string;
  hair: HairStyle;
  hairColor: string;
  eyes: string;
  beard: 'none' | 'stubble' | 'full';
  glasses: boolean;
  shirt: string;
  earrings: boolean;
  /** Lashes and a touch of lip colour. */
  lashes: boolean;
}

/** Family resemblance: relatives share a skin tone (give or take one shade) and hair colour. */
export interface Family {
  skin: number;
  hair: number;
}

export function lookFor(seed: number, gender: Gender, age: number, family?: Family): Look {
  // Mix the seed first: nearby seeds would otherwise give near-identical faces.
  let h = Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  const rng = new Rng((h ^ (h >>> 16)) | 0);
  const ownSkin = rng.int(0, SKINS.length - 1);
  const skinI = family ? Math.max(0, Math.min(SKINS.length - 1, family.skin + rng.int(-1, 1))) : ownSkin;
  // Darker skin, darker hair and eyes more often (not always).
  const dark = skinI >= 4;
  const ownHair = dark && rng.chance(0.85) ? rng.int(0, 1) : rng.int(0, HAIR_COLORS.length - 1);
  const hairI = family && rng.chance(0.8) ? family.hair : ownHair;
  const eyesI = dark && rng.chance(0.8) ? 0 : rng.int(0, EYE_COLORS.length - 1);
  const styles = STYLES[gender];
  const grey = age >= 60 || (age >= 45 && rng.chance((age - 40) / 30));
  return {
    skin: SKINS[skinI],
    hair: styles[rng.int(0, styles.length - 1)],
    hairColor: grey ? GREY : HAIR_COLORS[hairI],
    eyes: EYE_COLORS[eyesI],
    beard: gender === 'woman' || age < 17 ? 'none' : rng.chance(gender === 'man' ? 0.45 : 0.1) ? (rng.chance(0.5) ? 'stubble' : 'full') : 'none',
    glasses: rng.chance(age >= 45 ? 0.45 : 0.2),
    shirt: SHIRTS[rng.int(0, SHIRTS.length - 1)],
    lashes: gender === 'woman' || (gender === 'nonbinary' && rng.chance(0.5)),
    earrings: gender === 'woman' ? rng.chance(0.6) : gender === 'nonbinary' && rng.chance(0.4),
  };
}

/** A stable seed from someone's name, for people from before faces existed. */
export const nameSeed = (name: string, id: number) => [...name].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261 ^ id) | 0;

/** Your family's shared features, from your family name. */
export function familyOf(s: GameState): Family {
  const rng = new Rng(nameSeed(s.name.split(' ').slice(-1)[0] ?? s.name, 7));
  const skin = rng.int(0, SKINS.length - 1);
  return { skin, hair: skin >= 4 ? rng.int(0, 1) : rng.int(0, HAIR_COLORS.length - 1) };
}

const RELATIVES = ['parent', 'sibling', 'grandparent', 'child'];

export const personLook = (s: GameState, p: Person): Look =>
  lookFor(p.face ?? nameSeed(p.name, p.id), genderOf(p), personAge(s, p), RELATIVES.includes(p.role) ? familyOf(s) : undefined);

/** You: same family features as your parents and siblings (skin, hair). */
export const playerLook = (s: GameState): Look =>
  lookFor(nameSeed(s.name, s.birthdayDoy), s.gender ?? 'man', ageOn(s, s.day), familyOf(s));
