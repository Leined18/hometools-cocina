import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';

/** La cocina, con la olla humeando. El vapor va sobre la imagen, en tantos por ciento de ella. */
@Component({
  selector: 'ht-kitchen-hero',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="scene" aria-hidden="true">
      <i></i>
      <i></i>
      <i></i>
    </div>
    <div class="words">
      <p>{{ now | date: "EEEE d 'de' MMMM" }}</p>
      <h2>¿Qué comemos hoy?</h2>
    </div>
  `,
  styles: `
    :host {
      position: relative;
      display: flex;
      align-items: flex-end;
      height: clamp(340px, 40vw, 480px);
      margin-bottom: 22px;
      overflow: hidden;
      border-radius: 32px;
      container-type: size;
      isolation: isolate;
    }
    :host::after {
      content: '';
      position: absolute;
      inset: 0;
      z-index: -1;
      background: linear-gradient(transparent 42%, rgb(27 17 41 / 90%));
    }
    .scene {
      position: absolute;
      top: 50%;
      left: 50%;
      z-index: -2;
      width: max(100cqw, 200cqh);
      aspect-ratio: 2;
      translate: -50% -50%;
      background: url('../art/kitchen.webp') center / cover;
      animation: approach 24s ease-in-out infinite alternate;
    }
    .scene i {
      position: absolute;
      bottom: 52%;
      left: 80%;
      width: 7%;
      height: 34%;
      border-radius: 50%;
      background: radial-gradient(closest-side, rgb(255 255 255 / 75%), transparent);
      filter: blur(10px);
      opacity: 0;
      animation: steam 6s ease-in infinite;
    }
    .scene i:nth-child(2) {
      left: 84%;
      animation-delay: 2s;
    }
    .scene i:nth-child(3) {
      left: 76%;
      animation-delay: 4s;
    }
    .words {
      padding: clamp(20px, 4vw, 38px);
      color: #fff;
      animation: arrive 0.9s cubic-bezier(0.2, 0.8, 0.3, 1) backwards;
    }
    p {
      margin: 0 0 4px;
      font-size: 1.08rem;
    }
    p::first-letter {
      text-transform: uppercase;
    }
    h2 {
      font-size: clamp(2rem, 5.4vw, 3.6rem);
      line-height: 1.05;
    }
    @keyframes approach {
      to {
        transform: scale(1.06);
      }
    }
    @keyframes steam {
      from {
        transform: translateY(30%) scale(0.6);
      }
      35% {
        opacity: 0.6;
      }
      to {
        opacity: 0;
        transform: translate(12%, -45%) scale(1.5);
      }
    }
    @keyframes arrive {
      from {
        opacity: 0;
        transform: translateY(24px);
      }
    }
    @media (max-width: 760px) {
      /* En vertical se ve la mitad de la olla, los huevos y los limones. */
      .scene {
        translate: -70% -50%;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .scene,
      .scene i,
      .words {
        animation: none;
      }
    }
  `,
})
export class KitchenHero {
  protected readonly now = new Date();
}
