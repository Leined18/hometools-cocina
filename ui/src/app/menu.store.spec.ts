import { TestBed } from '@angular/core/testing';
import { MenuStore } from './menu.store';
import { Recipe } from './recipes.api';

const recipes = (n: number) =>
  Array.from(
    { length: n },
    (_, i) => ({ id: `r${i}`, meal: 'LUNCH', minutes: 30, steps: [] }) as unknown as Recipe,
  );

describe('MenuStore', () => {
  beforeEach(() => localStorage.clear());
  const store = () => {
    TestBed.resetTestingModule();
    return TestBed.inject(MenuStore);
  };
  const ids = (menu: MenuStore) => menu.slots(menu.thisWeek).map((slot) => slot.recipe.id);

  it('keeps this week when a new recipe arrives, and remembers what was changed', () => {
    const menu = store();
    menu.use(recipes(10));
    const changed = menu.another(menu.today, 'LUNCH')!;
    const before = ids(menu);
    expect(before).toContain(changed.id);

    const later = store();
    later.use(recipes(30));
    expect(ids(later)).toEqual(before);
  });

  it('adapts today to the energy there is, and gives the plan back', () => {
    const easy = recipes(3).map((r, i) => ({
      ...r,
      id: `easy${i}`,
      minutes: 10,
      steps: ['Mezcla'],
    }));
    const long = recipes(9).map((r) => ({ ...r, minutes: 90, steps: ['Hornea'] }));
    const menu = store();
    menu.use(long);
    const planned = menu.recipe(menu.today, 'LUNCH')!.id;
    menu.use([...long, ...easy]);
    const others = ids(menu).filter((id) => id !== planned);

    menu.setEnergy('LOW');
    expect(menu.recipe(menu.today, 'LUNCH')!.id).toMatch(/^easy/);
    expect(menu.another(menu.today, 'LUNCH')!.id).toMatch(/^easy/);
    expect(ids(menu)).toEqual(expect.arrayContaining(others));

    const later = store();
    expect(later.energy()).toBe('LOW');
    later.use([...long, ...easy]);
    later.setEnergy('HIGH');
    expect(later.recipe(later.today, 'LUNCH')!.id).toBe(planned);
  });

  it('fills the gap when a recipe is deleted', () => {
    const menu = store();
    menu.use(recipes(10));
    const gone = menu.recipe(menu.today, 'LUNCH')!.id;
    menu.use(recipes(10).filter((r) => r.id !== gone));
    expect(ids(menu)).toHaveLength(7);
    expect(ids(menu)).not.toContain(gone);
  });
});
