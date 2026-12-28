import { TestBed } from '@angular/core/testing';
import { MenuStore } from './menu.store';
import { Recipe } from './recipes.api';

const recipes = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `r${i}`, meal: 'LUNCH' }) as Recipe);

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

  it('fills the gap when a recipe is deleted', () => {
    const menu = store();
    menu.use(recipes(10));
    const gone = menu.recipe(menu.today, 'LUNCH')!.id;
    menu.use(recipes(10).filter((r) => r.id !== gone));
    expect(ids(menu)).toHaveLength(7);
    expect(ids(menu)).not.toContain(gone);
  });
});
