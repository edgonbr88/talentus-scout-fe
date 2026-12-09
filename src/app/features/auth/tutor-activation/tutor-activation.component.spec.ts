import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { TutorActivationComponent } from './tutor-activation.component';
import { BulkImportService } from '../../../core/services/bulk-import.service';

describe('TutorActivationComponent', () => {
  let component: TutorActivationComponent;
  let fixture: ComponentFixture<TutorActivationComponent>;
  let bulkImportServiceSpy: jasmine.SpyObj<BulkImportService>;

  beforeEach(async () => {
    bulkImportServiceSpy = jasmine.createSpyObj('BulkImportService', ['activateTutor', 'rejectTutor']);

    await TestBed.configureTestingModule({
      imports: [TutorActivationComponent],
      providers: [
        provideRouter([]),
        { provide: BulkImportService, useValue: bulkImportServiceSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              routeConfig: { path: 'auth/activar-tutor' },
              queryParams: { token: 'valid-token-123' }
            }
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TutorActivationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('debe bloquear el envío cuando el tutor no ha aceptado el consentimiento LOPNNA', () => {
    component.activationForm.setValue({
      password: 'Password2026*',
      confirmPassword: 'Password2026*',
      acceptLopnnaTerms: false
    });

    component.activateAccount();
    fixture.detectChanges();

    expect(component.showConsentError()).toBeTrue();
    expect(bulkImportServiceSpy.activateTutor).not.toHaveBeenCalled();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('#lopnna-consent-error')?.textContent).toContain('consentimiento LOPNNA');
  });

  it('debe enviar acceptLopnnaTerms: true al activar la cuenta con credenciales válidas', () => {
    bulkImportServiceSpy.activateTutor.and.returnValue(of({
      message: 'Cuenta activada y consentimiento LOPNNA registrado exitosamente.'
    }));

    component.activationForm.setValue({
      password: 'Password2026*',
      confirmPassword: 'Password2026*',
      acceptLopnnaTerms: true
    });

    component.activateAccount();
    fixture.detectChanges();

    expect(bulkImportServiceSpy.activateTutor).toHaveBeenCalledWith({
      token: 'valid-token-123',
      password: 'Password2026*',
      acceptLopnnaTerms: true
    });
    expect(component.successMessage()).toContain('Cuenta activada');
  });
});
