// Grouped cards: one button, then pick.
import { describe, expect, it } from 'vitest';
import { groupActions } from './groups';

const ids = (list: string[]) => list.map((id) => ({ id }));

describe('groupActions', () => {
  it('puts members behind one button where the first one was', () => {
    const out = groupActions('care', ids(['shower_home', 'cook_home', 'eat_cheap', 'energy_drink', 'restaurant']));
    expect(out.map((o) => (o.kind === 'card' ? o.action.id : `group:${o.key}`))).toEqual(['shower_home', 'group:eat', 'energy_drink']);
  });

  it('a group with one visible option stays a normal card', () => {
    const out = groupActions('study', ids(['enrol_ged', 'enrol_coding', 'loan_coding', 'library']));
    expect(out.map((o) => (o.kind === 'card' ? o.action.id : `group:${o.key}`))).toEqual(['enrol_ged', 'group:coding', 'library']);
  });

  it('one gig button per talent', () => {
    const out = groupActions('talent', ids(['practice_singing', 'gig_singing_busk', 'gig_singing_bar', 'practice_guitar', 'gig_guitar_busk', 'gig_guitar_bar']));
    expect(out.filter((o) => o.kind === 'group').map((o) => (o.kind === 'group' ? o.key : ''))).toEqual(['singing', 'guitar']);
  });
});

describe('business groups', () => {
  it('one button per business you own', () => {
    const out = groupActions('business', ids(['biz_buy_studio', 'biz_work_cleaning', 'biz_fire_manager_cleaning', 'biz_sell_cleaning', 'biz_work_food_truck', 'biz_sell_food_truck']));
    expect(out.map((o) => (o.kind === 'card' ? o.action.id : `group:${o.key}`))).toEqual(['biz_buy_studio', 'group:cleaning', 'group:food_truck']);
  });
});
