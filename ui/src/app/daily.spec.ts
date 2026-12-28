import { addDays, monthOf, proposals, weekOf } from './daily';
import { Recipe } from './recipes.api';

const recipes = Array.from(
  { length: 11 },
  (_, i) => ({ id: `r${i}`, meal: i < 10 ? 'LUNCH' : 'DINNER' }) as Recipe,
);
const today = (list: Recipe[], day: string) => proposals(list, 'LUNCH', day)[0].id;

describe('days', () => {
  it('starts the week on Monday, also across years', () => {
    expect(weekOf('2027-01-01')).toEqual(weekOf('2026-12-28'));
    expect(weekOf('2027-01-03')[0]).toBe('2026-12-28');
    expect(weekOf('2027-01-04')[0]).toBe('2027-01-04');
    expect(monthOf('2028-02-10')).toHaveLength(29);
  });
});

describe('proposals', () => {
  it('gives the same menu whatever the order they arrive in, and only from that meal', () => {
    expect(today([...recipes].reverse(), '2026-12-28')).toBe(today(recipes, '2026-12-28'));
    expect(proposals(recipes, 'DINNER', '2026-12-30').map((r) => r.id)).toEqual(['r10']);
    expect(proposals(recipes, 'DESSERT', '2026-12-28')).toEqual([]);
  });

  it('does not repeat a recipe within the week', () => {
    const week = weekOf('2026-12-28').map((day) => today(recipes, day));
    expect(new Set(week).size).toBe(7);
    // «Otra» da primero las que no salen esa semana, y al final las ha dado todas.
    const others = proposals(recipes, 'LUNCH', '2026-12-30').map((r) => r.id);
    expect(others.slice(1, 4).some((id) => week.includes(id))).toBe(false);
    expect(new Set(others).size).toBe(10);
  });

  it('changes from one week to another', () => {
    const mondays = Array.from({ length: 52 }, (_, i) =>
      today(recipes, addDays('2026-12-28', i * 7)),
    );
    expect(new Set(mondays).size).toBeGreaterThan(6);
  });
});
