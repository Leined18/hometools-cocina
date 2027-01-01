import { TestBed } from '@angular/core/testing';
import { feedbackLink, listenForInstall, OwnApp } from './own-app';

describe('OwnApp', () => {
  beforeEach(() => vi.stubGlobal('matchMedia', () => ({ matches: false })));
  afterEach(() => vi.unstubAllGlobals());

  function render() {
    const fixture = TestBed.createComponent(OwnApp);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const install = () => {
      root.querySelector('button')?.click();
      fixture.detectChanges();
    };
    return { root, install };
  }

  it('installs with the browser when it offers it, and says how when it does not', () => {
    listenForInstall();
    const prompt = vi.fn();
    window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt }));
    const { root, install } = render();
    install();
    expect(prompt).toHaveBeenCalledOnce();
    expect(root.querySelector('[role=status]')).toBeNull();

    install();
    expect(prompt).toHaveBeenCalledOnce();
    expect(root.querySelector('[role=status]')!.textContent).toContain(
      'Añadir a pantalla de inicio',
    );
  });

  it('does not offer to install what is already installed', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    expect(render().root.querySelector('button')).toBeNull();
  });

  it('leads to the feedback about this module only behind the portal', () => {
    expect(feedbackLink('/apps/almacen/')).toBe('/#ideas/almacen');
    expect(feedbackLink('/')).toBeNull();
  });
});
