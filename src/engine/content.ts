// Loads the JSON content once and gives it proper types.
// Adding a new item or storylet = editing JSON, no engine changes.

import itemsJson from '../data/items.json';
import storyletsJson from '../data/storylets.json';
import type { ItemDef, StoryletDef } from './types';

export const ITEMS: ItemDef[] = itemsJson as ItemDef[];
export const STORYLETS: StoryletDef[] = storyletsJson as StoryletDef[];

export function getItem(id: string): ItemDef | undefined {
  return ITEMS.find((item) => item.id === id);
}
