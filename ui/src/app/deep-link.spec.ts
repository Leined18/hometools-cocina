import { recipeIdFromHash } from './deep-link';

describe('recipeIdFromHash', () => {
  it('reads the recipe of a search link and ignores anything else', () => {
    const id = '6f1c4a8e-0000-4000-8000-000000000001';
    expect(recipeIdFromHash(`#receta/${id}`)).toBe(id);
    expect(recipeIdFromHash(`#elemento/${id}`)).toBeNull();
    expect(recipeIdFromHash('#receta/../../x')).toBeNull();
    expect(recipeIdFromHash('')).toBeNull();
  });
});
