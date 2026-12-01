// Loads the JSON content once and gives it proper types.
// Adding a new item or storylet = editing JSON, no engine changes.

import backgroundsJson from '../data/backgrounds.json';
import businessesJson from '../data/businesses.json';
import careersJson from '../data/careers.json';
import crimesJson from '../data/crimes.json';
import educationJson from '../data/education.json';
import itemsJson from '../data/items.json';
import storyletsJson from '../data/storylets.json';
import talentsJson from '../data/talents.json';
import traitsJson from '../data/traits.json';
import type { BackgroundDef, BusinessDef, CareerDef, CourseDef, CrimeDef, ItemDef, StoryletDef, TalentDef, TraitDef } from './types';

export const ITEMS: ItemDef[] = itemsJson as unknown as ItemDef[];
export const STORYLETS: StoryletDef[] = storyletsJson as unknown as StoryletDef[];
// via unknown: JSON inference makes optional keys "undefined", which TS rejects.
export const CAREERS: CareerDef[] = careersJson as unknown as CareerDef[];

export function getCareer(id: string): CareerDef | undefined {
  return CAREERS.find((c) => c.id === id);
}

export function getItem(id: string): ItemDef | undefined {
  return ITEMS.find((item) => item.id === id);
}

export const BACKGROUNDS: BackgroundDef[] = backgroundsJson as unknown as BackgroundDef[];
export const TRAITS: TraitDef[] = traitsJson as unknown as TraitDef[];

export const getStorylet = (id: string) => STORYLETS.find((s) => s.id === id);
export const getBackground = (id: string) =>
  BACKGROUNDS.find((b) => b.id === id) ??
  (id === 'heir' ? { id: 'heir', name: 'Heir', intro: 'You grew up in the family your parent built. Now it is your turn.', start: {} } : undefined);
export const getTrait = (id: string) => TRAITS.find((t) => t.id === id);
export const CRIMES: CrimeDef[] = crimesJson as unknown as CrimeDef[];
export const TALENTS: TalentDef[] = talentsJson as unknown as TalentDef[];
export const COURSES: CourseDef[] = educationJson as unknown as CourseDef[];
export const BUSINESSES: BusinessDef[] = businessesJson as unknown as BusinessDef[];
