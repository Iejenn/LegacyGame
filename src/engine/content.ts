// Loads the JSON content once and gives it proper types.
// Adding a new item or storylet = editing JSON, no engine changes.

import careersJson from '../data/careers.json';
import itemsJson from '../data/items.json';
import storyletsJson from '../data/storylets.json';
import type { CareerDef, ItemDef, StoryletDef } from './types';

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
