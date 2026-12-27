import { itemIdFromHash } from './deep-link';

describe('itemIdFromHash', () => {
  it('reads the item of a search link and ignores anything else', () => {
    const id = '6f1c4a8e-0000-4000-8000-000000000001';
    expect(itemIdFromHash(`#elemento/${id}`)).toBe(id);
    expect(itemIdFromHash(`#par/${id}`)).toBeNull();
    expect(itemIdFromHash('#elemento/../../x')).toBeNull();
    expect(itemIdFromHash('')).toBeNull();
  });
});
