import { ChangeDetectionStrategy, Component } from '@angular/core';
import { isEmbedded } from './auth.config';
import { Icon } from './icon';

/**
 * Lleva a Almacén. Dentro del portal web lo abre el portal (`/#almacen`), para que su barra diga dónde estás. En las
 * apps instaladas el portal vive en otro origen y salir de él cerraría la app: se abre en el mismo hueco, como sola.
 */
export function almacenLink(embedded: boolean, sameOriginPortal: () => boolean) {
  return embedded && sameOriginPortal()
    ? { href: '../../#almacen', target: '_top' }
    : { href: '../almacen/', target: '_self' };
}

function portalIsHere(): boolean {
  try {
    return window.top!.location.origin === location.origin;
  } catch {
    return false;
  }
}

@Component({
  selector: 'ht-almacen-link',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="button button-ghost" [href]="link.href" [target]="link.target">
      <ht-icon name="box" /> Abrir Almacén
    </a>
  `,
  styles: `
    a {
      color: inherit;
      text-decoration: none;
    }
  `,
})
export class AlmacenLink {
  protected readonly link = almacenLink(isEmbedded(), portalIsHere);
}
