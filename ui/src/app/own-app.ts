import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

/** Lo que manda Chrome cuando la app se puede instalar. No está en los tipos de TypeScript: no es estándar. */
interface InstallOffer extends Event {
  prompt(): Promise<unknown>;
}

const offer = signal<InstallOffer | null>(null);

/** El navegador lo ofrece una sola vez, quizá antes de que la app se pinte: se llama al arrancar. */
export function listenForInstall(win: Window = window): void {
  win.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    offer.set(event as InstallOffer);
  });
  win.addEventListener('appinstalled', () => offer.set(null));
}

/** Lo que el módulo lleva en su cabecera cuando se abre solo, sin la barra del portal: Feedback e instalarlo. */
@Component({
  selector: 'ht-own-app',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (feedback) {
      <a class="button button-ghost" [href]="feedback">Feedback</a>
    }
    @if (!installed) {
      <button type="button" class="button button-ghost" (click)="install()">Instalar</button>
    }
    @if (help()) {
      <p role="status">
        Abre el menú del navegador y elige «Instalar» o «Añadir a pantalla de inicio».
        <button type="button" class="button button-ghost" (click)="help.set(false)">
          Entendido
        </button>
      </p>
    }
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    a {
      color: inherit;
      text-decoration: none;
    }
    @media (max-width: 560px) {
      .button {
        padding-inline: 12px;
      }
    }
    p {
      position: fixed;
      z-index: 20;
      right: 16px;
      bottom: 16px;
      left: 16px;
      display: flex;
      align-items: center;
      gap: 12px;
      max-width: 30rem;
      margin: 0 0 0 auto;
      padding: 12px 16px;
      background: var(--ht-color-surface);
      border: 1px solid var(--ht-color-border);
      border-radius: var(--ht-radius-md);
    }
  `,
})
export class OwnApp {
  /** Feedback está en la portada. Con el módulo en su propio servidor, sin ella, no hay dónde escribir. */
  protected readonly feedback = feedbackLink(location.pathname);
  protected readonly installed = matchMedia('(display-mode: standalone)').matches;
  /** Safari y Firefox no dejan ofrecerlo desde la página: se dice cómo se hace. */
  protected readonly help = signal(false);

  protected install(): void {
    const ready = offer();
    if (ready) {
      // Cada ofrecimiento vale una vez. Si dice que no, el navegador manda otro más adelante.
      offer.set(null);
      void ready.prompt();
    } else {
      this.help.set(true);
    }
  }
}

/** `/apps/almacen/` → `/#ideas/almacen`: Feedback, con este módulo ya elegido. */
export function feedbackLink(path: string): string | null {
  const module = /^\/apps\/([\w-]+)\//.exec(path)?.[1];
  return module ? `/#ideas/${module}` : null;
}
