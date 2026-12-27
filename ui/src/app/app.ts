import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AccessRequest } from './access-request';
import { Catalog } from './catalog';
import { Icon } from './icon';
import { MODULE } from './module';
import { SessionService } from './session.service';

/** Marco de la app: cabecera, sesión y catálogo. */
@Component({
  selector: 'ht-root',
  imports: [AccessRequest, Catalog, Icon],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly module = MODULE;
  protected readonly session = inject(SessionService);

  protected initials(name: string | undefined | null): string {
    return (name ?? '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join('');
  }
}
