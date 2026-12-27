import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, Observable } from 'rxjs';
import { AccessApi, AccessStatus } from './access.api';
import { MODULE } from './module';

/** Lo que ve quien tiene cuenta pero no permiso para usar este módulo: puede pedirlo y saber cómo va. */
@Component({
  selector: 'ht-access-request',
  template: `
    <section aria-labelledby="access-title" aria-live="polite">
      @switch (status()) {
        @case ('NONE') {
          <h2 id="access-title">Pide acceso a {{ name }}</h2>
          <p>
            Tu cuenta todavía no puede usarlo. Un administrador recibirá tu solicitud y decidirá.
          </p>
          <button
            type="button"
            class="button button-primary button-lg"
            [disabled]="busy()"
            (click)="request()"
          >
            Pedir acceso
          </button>
        }
        @case ('PENDING') {
          <h2 id="access-title">Solicitud enviada</h2>
          <p>
            Falta que un administrador la acepte. Después, cierra sesión y vuelve a entrar para usar
            {{ name }}.
          </p>
        }
        @case ('GRANTED') {
          <h2 id="access-title">Ya tienes acceso</h2>
          <p>Cierra sesión y vuelve a entrar para empezar a usar {{ name }}.</p>
        }
        @default {
          <h2 id="access-title">Tu cuenta no puede usar {{ name }}</h2>
          @if (busy()) {
            <p>Comprobando tu acceso…</p>
          }
        }
      }
      @if (failed()) {
        <p class="alert alert-error" role="alert">
          No se ha podido consultar ni pedir el acceso. Inténtalo de nuevo o habla con un
          administrador de VitaTools.
        </p>
        <button type="button" class="button button-ghost" [disabled]="busy()" (click)="check()">
          Reintentar
        </button>
      }
    </section>
  `,
  styles: `
    section {
      max-width: 640px;
      margin: 48px auto;
      padding: 32px;
      text-align: center;
      background: var(--ht-color-surface);
      border-radius: 16px;
      box-shadow: var(--ht-shadow-md);
    }
    h2 {
      margin-bottom: 12px;
      font-size: 1.5rem;
    }
    p:not(.alert) {
      margin: 0 0 24px;
      color: var(--ht-color-text-muted);
    }
    .alert {
      margin: 16px 0;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccessRequest {
  private readonly api = inject(AccessApi);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly name = MODULE.name;
  protected readonly status = signal<AccessStatus | null>(null);
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);

  constructor() {
    this.check();
  }

  protected check(): void {
    this.run(this.api.status());
  }

  protected request(): void {
    this.run(this.api.request());
  }

  private run(call: Observable<AccessStatus>): void {
    this.busy.set(true);
    this.failed.set(false);
    call
      .pipe(
        finalize(() => this.busy.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (status) => this.status.set(status),
        error: () => this.failed.set(true),
      });
  }
}
