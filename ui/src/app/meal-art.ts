import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Meal } from './recipes.api';

/** El dibujo de cada comida. Su color lo pone la clase `meal-…` de quien lo usa. */
@Component({
  selector: 'ht-meal-art',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 120 80">
      @switch (meal()) {
        @case ('BREAKFAST') {
          <circle class="glow" cx="60" cy="50" r="24" />
          <path class="line" d="M60 14v-7M34 24l-5-5M86 24l5-5M24 48h-8M96 48h8" />
          <path class="ground" d="M-600 62h1320v60H-600z" />
          <path class="solid" d="M42 46h32v14a12 12 0 0 1-12 12h-8a12 12 0 0 1-12-12z" />
          <path class="line dark" d="M74 51h5a6 6 0 0 1 0 12h-5" />
          <path class="line steam" d="M52 40c-3-4 3-6 0-10M64 40c-3-4 3-6 0-10" />
        }
        @case ('LUNCH') {
          <path class="ground" d="M-600 62h1320v60H-600z" />
          <path class="glow" d="M22 66c0-32 76-32 76 0z" />
          <path class="solid" d="M34 42h52v20a10 10 0 0 1-10 10H44a10 10 0 0 1-10-10z" />
          <path class="line dark" d="M34 49h-7M86 49h7" />
          <path class="line" d="M31 38h58M56 33h8" />
          <path
            class="line steam"
            d="M48 28c-3-4 3-6 0-11M60 25c-3-4 3-6 0-11M72 28c-3-4 3-6 0-11"
          />
        }
        @case ('DINNER') {
          <path class="glow" d="M92 10a13 13 0 1 0 12 19A15 15 0 0 1 92 10z" />
          <path class="star" d="M20 14h.01M38 24h.01M66 10h.01M14 38h.01" />
          <path class="ground" d="M-600 62h1320v60H-600z" />
          <path class="solid" d="M34 48h52c0 14-10 24-26 24S34 62 34 48z" />
          <path class="line dark" d="M42 55c4 6 10 9 18 9" />
          <path class="line steam" d="M52 41c-3-4 3-6 0-10M66 41c-3-4 3-6 0-10" />
        }
        @case ('SNACK') {
          <circle class="glow" cx="60" cy="46" r="30" />
          <path class="ground" d="M-600 62h1320v60H-600z" />
          <path
            class="solid"
            d="M60 38c-14-8-26 2-22 17 3 12 12 19 22 15 10 4 19-3 22-15 4-15-8-25-22-17z"
          />
          <path class="line" d="M60 38c0-8 3-13 9-16" />
          <path class="line dark" d="M46 52c0-4 2-7 5-8" />
        }
        @case ('DESSERT') {
          <circle class="glow" cx="60" cy="42" r="28" />
          <path class="ground" d="M-600 62h1320v60H-600z" />
          <path class="solid" d="M36 46h48l-5 26H41z" />
          <path class="top" d="M34 47c0-9 8-10 11-15 4-7 26-7 30 0 3 5 11 6 11 15z" />
          <circle class="cherry" cx="60" cy="24" r="5" />
          <path class="line dark" d="M49 52l2 16M60 52v16M71 52l-2 16" />
        }
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
      overflow: hidden;
      background: linear-gradient(
        180deg,
        color-mix(in srgb, var(--meal) 22%, var(--ht-color-surface-muted)),
        color-mix(in srgb, var(--meal) 8%, var(--ht-color-surface))
      );
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
      overflow: visible;
    }
    path,
    circle {
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .glow {
      fill: var(--meal);
      opacity: 0.3;
    }
    .ground {
      fill: color-mix(in srgb, var(--meal) 14%, var(--ht-color-surface));
    }
    .solid {
      fill: var(--meal);
    }
    .top {
      fill: #fff3e6;
    }
    .cherry {
      fill: #e0526a;
    }
    .line {
      fill: none;
      stroke: var(--meal);
      stroke-width: 3;
    }
    .dark {
      stroke: rgb(43 20 48 / 45%);
    }
    .star {
      fill: none;
      stroke: #fff6ee;
      stroke-width: 2.4;
      opacity: 0.8;
    }
    .steam {
      stroke: #fff6ee;
      opacity: 0.55;
      stroke-width: 2.4;
    }
  `,
})
export class MealArt {
  readonly meal = input.required<Meal>();
}
