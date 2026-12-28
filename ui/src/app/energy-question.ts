import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ENERGIES, Energy } from './energy';

/** «¿Con cuánta energía llegas hoy?»: grande hasta que se contesta; después, tres botones por si cambia el día. */
@Component({
  selector: 'ht-energy-question',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.answered]': 'compact()' },
  template: `
    <h2 id="energy-title">
      {{ compact() ? 'Tu energía hoy' : '¿Con cuánta energía llegas hoy?' }}
    </h2>
    <div class="levels" role="group" aria-labelledby="energy-title">
      @for (level of levels; track level.id) {
        <button
          type="button"
          [attr.data-energy]="level.id"
          [attr.aria-pressed]="value() === level.id"
          (click)="chosen.emit(level.id)"
        >
          <!-- El fuego de la cocina: al mínimo, a medias o a tope. -->
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <path
              class="outer"
              d="M24 4c2 9 13 13 13 25a13 13 0 0 1-26 0c0-6 3-9 5-13 1 4 3 5 4 6 1-7 1-12 4-18Z"
            />
            <path
              class="inner"
              d="M24 23c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 1 1 1 2 2 2 0-3 0-5 1-7Z"
            />
          </svg>
          <span class="name">{{ level.name }}</span>
          @if (!compact()) {
            <span class="promise">{{ level.promise }}</span>
          }
        </button>
      }
    </div>
    @if (compact()) {
      <p class="promise" aria-live="polite">{{ promise() }}</p>
    } @else {
      <button type="button" class="skip" (click)="skipped.emit()">Solo quiero ver el menú</button>
    }
  `,
  styles: `
    :host {
      display: grid;
      justify-items: center;
      gap: 16px;
      margin-bottom: 26px;
      text-align: center;
    }
    h2 {
      font-size: clamp(1.4rem, 4vw, 2rem);
    }
    .levels {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
      width: 100%;
    }
    .levels button {
      display: grid;
      justify-items: center;
      align-content: start;
      gap: 6px;
      padding: 22px 16px;
      border: 1px solid var(--ht-color-border);
      border-radius: 28px;
      background:
        radial-gradient(14rem 9rem at 50% 0, rgb(255 150 80 / var(--glow)), transparent 75%),
        var(--ht-color-surface);
      cursor: pointer;
      transition:
        transform 0.25s cubic-bezier(0.2, 0.8, 0.3, 1),
        border-color 0.2s;
    }
    .levels button:hover {
      transform: translateY(-3px);
      border-color: #ffb27a;
    }
    [data-energy='LOW'] {
      --scale: 0.5;
      --glow: 8%;
    }
    [data-energy='NORMAL'] {
      --scale: 0.75;
      --glow: 16%;
    }
    [data-energy='HIGH'] {
      --scale: 1;
      --glow: 28%;
    }
    svg {
      width: 72px;
      height: 72px;
      overflow: visible;
    }
    path {
      transform: scale(var(--scale));
      transform-origin: 24px 42px;
      animation: flicker 2.6s ease-in-out infinite alternate;
    }
    .outer {
      fill: #ff8a4c;
    }
    .inner {
      fill: #ffe08a;
      animation-delay: -1.3s;
    }
    .name {
      font-size: 1.12rem;
      font-weight: 700;
    }
    .promise {
      margin: 0;
      color: var(--ht-color-text-muted);
      font-size: 0.92rem;
      line-height: 1.4;
    }
    .skip {
      min-height: 44px;
      padding: 0 12px;
      border: 0;
      background: none;
      color: var(--ht-color-text-muted);
      text-decoration: underline;
      text-underline-offset: 3px;
      cursor: pointer;
    }

    /* Ya contestada: una fila discreta. */
    :host(.answered) {
      gap: 8px;
    }
    :host(.answered) h2 {
      font-size: 1rem;
    }
    :host(.answered) .levels {
      gap: 8px;
      max-width: 480px;
    }
    :host(.answered) .levels button {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 48px;
      padding: 0 10px;
      border-radius: 999px;
    }
    :host(.answered) svg {
      width: 24px;
      height: 24px;
    }
    :host(.answered) .name {
      font-size: 0.96rem;
      font-weight: 600;
    }
    .levels [aria-pressed='true'] {
      border-color: #ffb27a;
      box-shadow: inset 0 0 0 1px #ffb27a;
    }
    @keyframes flicker {
      to {
        transform: scale(var(--scale)) scaleY(1.07) skewX(-3deg);
      }
    }
    @media (max-width: 620px) {
      :host(.answered) .levels {
        gap: 6px;
      }
      :host(.answered) .levels button {
        gap: 0;
        padding-inline: 4px 10px;
        font-size: 0.94rem;
        white-space: nowrap;
      }
      :host(:not(.answered)) .levels {
        grid-template-columns: 1fr;
        gap: 10px;
      }
      :host(:not(.answered)) .levels button {
        grid-template-columns: 56px 1fr;
        justify-items: start;
        gap: 0 14px;
        padding: 12px 18px;
        text-align: left;
        border-radius: 22px;
      }
      :host(:not(.answered)) svg {
        grid-row: 1 / 3;
        width: 56px;
        height: 56px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      path {
        animation: none;
      }
    }
  `,
})
export class EnergyQuestion {
  readonly value = input<Energy | null>(null);
  /** Ya se ha contestado, o se ha preferido no contestar. */
  readonly compact = input(false);
  readonly chosen = output<Energy>();
  readonly skipped = output<void>();

  protected readonly levels = ENERGIES;
  protected readonly promise = computed(
    () => ENERGIES.find(({ id }) => id === this.value())?.promise ?? '',
  );
}
