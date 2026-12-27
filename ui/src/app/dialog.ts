import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';

let nextId = 0;

/** Ventana modal con título y botón de cerrar. El contenido y los botones los pone quien la usa. */
@Component({
  selector: 'ht-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      class="dialog"
      [class.dialog-wide]="size() === 'wide'"
      [class.dialog-narrow]="size() === 'narrow'"
      [attr.aria-labelledby]="titleId"
      (close)="closed.emit()"
    >
      <header class="dialog-header">
        <h2 [id]="titleId">{{ heading() }}</h2>
        <button type="button" class="icon-button" (click)="close()" aria-label="Cerrar">✕</button>
      </header>
      <ng-content />
    </dialog>
  `,
})
export class Dialog {
  readonly heading = input.required<string>();
  readonly size = input<'narrow' | 'normal' | 'wide'>('normal');
  readonly closed = output<void>();

  protected readonly titleId = `dialog-title-${nextId++}`;
  private readonly element = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  open(): void {
    const dialog = this.element().nativeElement;
    if (!dialog.open) {
      dialog.showModal();
    }
  }

  close(): void {
    this.element().nativeElement.close();
  }
}
