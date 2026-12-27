import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  catchError,
  combineLatest,
  debounceTime,
  distinctUntilChanged,
  filter,
  map,
  of,
  Subject,
  switchMap,
  take,
  tap,
} from 'rxjs';
import { initialHash, itemIdFromHash } from './deep-link';
import { Dialog } from './dialog';
import { Icon } from './icon';
import { PageOf, Item, ItemInput, ItemQuery, ItemsApi } from './items.api';
import { ItemForm } from './item-form';
import { toUiProblem, UiProblem } from './problem';
import { SessionService } from './session.service';

const PAGE_SIZE = 12;

type LoadState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; page: PageOf<Item> }
  | { kind: 'error'; problem: UiProblem };

/** Catálogo de elementos: búsqueda, ficha de detalle y alta, edición y borrado. */
@Component({
  selector: 'ht-catalog',
  imports: [Dialog, Icon, ItemForm],
  templateUrl: './catalog.html',
  styleUrl: './catalog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Catalog {
  protected readonly session = inject(SessionService);
  private readonly api = inject(ItemsApi);
  private readonly destroyRef = inject(DestroyRef);

  private readonly formDialog = viewChild.required<Dialog>('formDialog');
  private readonly detail = viewChild.required<Dialog>('detail');
  private readonly confirmDialog = viewChild.required<Dialog>('confirmDialog');
  private readonly itemForm = viewChild.required(ItemForm);

  protected readonly query = signal<ItemQuery>({
    q: '',
    category: '',
    page: 0,
    size: PAGE_SIZE,
  });
  private readonly refresh = signal(0);
  protected readonly state = signal<LoadState>({ kind: 'idle' });
  protected readonly categories = signal<string[]>([]);
  protected readonly announcement = signal('');

  protected readonly selected = signal<Item | null>(null);
  protected readonly editing = signal<Item | null>(null);
  protected readonly saving = signal(false);
  protected readonly formProblem = signal<UiProblem | null>(null);
  protected readonly deleteProblem = signal<UiProblem | null>(null);

  protected readonly linkError = signal(false);

  protected readonly page = computed(() => {
    const s = this.state();
    return s.kind === 'ready' ? s.page : null;
  });
  protected readonly hasFilters = computed(
    () => !!this.query().q?.trim() || !!this.query().category,
  );

  private readonly searchText$ = new Subject<string>();

  constructor() {
    this.searchText$
      .pipe(
        map((t) => t.trim()),
        debounceTime(300),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe((q) => this.query.update((cur) => ({ ...cur, q, page: 0 })));

    const authenticated$ = toObservable(this.session.authenticated).pipe(filter(Boolean));

    combineLatest([authenticated$, toObservable(this.query), toObservable(this.refresh)])
      .pipe(
        tap(() => this.state.set({ kind: 'loading' })),
        switchMap(([, q]) =>
          this.api.search(q).pipe(
            map((page): LoadState => ({ kind: 'ready', page })),
            catchError((err) => of<LoadState>({ kind: 'error', problem: toUiProblem(err) })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((s) => {
        this.state.set(s);
        if (s.kind === 'ready') {
          const n = s.page.totalItems;
          this.announcement.set(n === 1 ? '1 elemento encontrado' : `${n} elementos encontrados`);
        }
      });

    combineLatest([authenticated$, toObservable(this.refresh)])
      .pipe(
        switchMap(() => this.api.categories().pipe(catchError(() => of([] as string[])))),
        takeUntilDestroyed(),
      )
      .subscribe((c) => this.categories.set(c));

    // Enlaces del buscador universal: al abrir la app y si llegan con ella ya abierta.
    const onHashChange = () => this.openLink(location.hash);
    window.addEventListener('hashchange', onHashChange);
    this.destroyRef.onDestroy(() => window.removeEventListener('hashchange', onHashChange));
    authenticated$.pipe(take(1)).subscribe(() => this.openLink(initialHash));
  }

  private openLink(hash: string): void {
    const id = itemIdFromHash(hash);
    if (!id) {
      return;
    }
    this.linkError.set(false);
    this.api
      .get(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (item) => this.open(item),
        error: () => this.linkError.set(true),
      });
  }

  // --- Búsqueda y paginación ---
  protected onSearch(text: string): void {
    this.searchText$.next(text);
  }

  protected onCategory(value: string): void {
    this.query.update((cur) => ({ ...cur, category: value, page: 0 }));
  }

  protected clearFilters(search: HTMLInputElement): void {
    search.value = '';
    this.searchText$.next('');
    this.query.update((cur) => ({ ...cur, q: '', category: '', page: 0 }));
  }

  protected goTo(page: number): void {
    this.query.update((cur) => ({ ...cur, page }));
  }

  protected retry(): void {
    this.refresh.update((n) => n + 1);
  }

  // --- Detalle ---
  protected open(item: Item): void {
    this.selected.set(item);
    this.detail().open();
  }

  // --- Alta y edición ---
  protected startCreate(): void {
    this.editing.set(null);
    this.formProblem.set(null);
    this.itemForm().load(null);
    this.formDialog().open();
  }

  protected startEdit(item: Item): void {
    this.detail().close();
    this.editing.set(item);
    this.formProblem.set(null);
    this.itemForm().load(item);
    this.formDialog().open();
  }

  protected save(input: ItemInput): void {
    const current = this.editing();
    this.saving.set(true);
    this.formProblem.set(null);
    const request$ = current ? this.api.update(current, input) : this.api.create(input);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.formDialog().close();
        this.announcement.set(`«${saved.name}» guardado`);
        this.retry();
      },
      error: (err) => {
        this.saving.set(false);
        this.formProblem.set(toUiProblem(err));
      },
    });
  }

  // --- Borrado ---
  protected askDelete(): void {
    this.detail().close();
    this.deleteProblem.set(null);
    this.confirmDialog().open();
  }

  protected confirmDelete(item: Item): void {
    this.saving.set(true);
    this.api
      .delete(item)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.confirmDialog().close();
          this.announcement.set(`«${item.name}» eliminado`);
          // Si era el último de la página, vuelve a la anterior.
          const p = this.page();
          if (p && p.items.length === 1 && p.page > 0) {
            this.goTo(p.page - 1);
          } else {
            this.retry();
          }
        },
        error: (err) => {
          this.saving.set(false);
          this.deleteProblem.set(toUiProblem(err));
        },
      });
  }
}
