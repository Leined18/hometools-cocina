import { almacenLink } from './almacen-link';

describe('almacenLink', () => {
  it('lets the web portal open it, and stays inside the installed apps', () => {
    expect(almacenLink(true, () => true)).toEqual({ href: '../../#almacen', target: '_top' });
    expect(almacenLink(true, () => false).target).toBe('_self');
    expect(almacenLink(false, () => true).href).toBe('../almacen/');
  });
});
