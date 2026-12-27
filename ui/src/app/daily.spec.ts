import { dayKey, pick } from './daily';
import { Recipe } from './recipes.api';

const recipes = Array.from(
  { length: 7 },
  (_, i) => ({ id: `r${i}`, meal: i < 6 ? 'LUNCH' : 'DINNER' }) as Recipe,
);

describe('pick', () => {
  it('keeps the same recipe all day and only from that meal', () => {
    const first = pick(recipes, 'LUNCH', '2026-12-27', 0);
    expect(pick([...recipes].reverse(), 'LUNCH', '2026-12-27', 0)).toBe(first);
    expect(first?.meal).toBe('LUNCH');
    expect(pick(recipes, 'DINNER', '2026-12-27', 5)?.id).toBe('r6');
    expect(pick(recipes, 'DESSERT', '2026-12-27', 0)).toBeNull();
  });

  it('goes through all of them before repeating', () => {
    const seen = [0, 1, 2, 3, 4, 5].map((n) => pick(recipes, 'LUNCH', '2026-12-27', n)!.id);
    expect(new Set(seen).size).toBe(6);
    expect(pick(recipes, 'LUNCH', '2026-12-27', 6)!.id).toBe(seen[0]);
  });

  it('changes from one day to another', () => {
    const year = Array.from(
      { length: 365 },
      (_, d) => pick(recipes, 'LUNCH', dayKey(new Date(2026, 0, d + 1)), 0)!.id,
    );
    expect(new Set(year).size).toBe(6);
  });
});
