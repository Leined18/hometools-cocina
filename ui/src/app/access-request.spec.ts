import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AccessRequest } from './access-request';
import { MODULE } from './module';

const URL = `../admin/api/v1/me/access/${MODULE.requestRole}`;

describe('AccessRequest', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<AccessRequest>;
  let page: HTMLElement;

  const answer = (method: string, status: string) => {
    http.expectOne({ method, url: URL }).flush({ status });
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AccessRequest);
    page = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('asks for access and says it is waiting', () => {
    answer('GET', 'NONE');
    page.querySelector('button')!.click();
    answer('PUT', 'PENDING');

    expect(page.querySelector('h2')?.textContent).toBe('Solicitud enviada');
    expect(page.querySelector('button')).toBeNull();
  });

  it('tells people who were already accepted to sign in again', () => {
    answer('GET', 'GRANTED');

    expect(page.textContent).toContain('Cierra sesión y vuelve a entrar');
  });

  it('explains it when Administración does not answer and lets them retry', () => {
    http.expectOne(URL).flush(null, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();
    expect(page.querySelector('[role=alert]')).not.toBeNull();

    page.querySelector('button')!.click();
    answer('GET', 'NONE');

    expect(page.querySelector('[role=alert]')).toBeNull();
    expect(page.textContent).toContain('Pedir acceso');
  });
});
