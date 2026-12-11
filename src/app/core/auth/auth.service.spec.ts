import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { jwtInterceptor } from './jwt.interceptor';

describe('TS-78: AuthService + jwtInterceptor hidratación de sesión tras redirección externa', () => {
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([jwtInterceptor])),
        provideHttpClientTesting(),
        provideRouter([])
      ]
    });
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigate');
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('debe cargar /api/v1/auth/me con Bearer token sin provocar NG0200 ni cerrar sesión al volver de VexPay', async () => {
    localStorage.setItem('talentus_token', 'jwt-persistente-vexpay');

    const authService = TestBed.inject(AuthService);
    expect(authService.isAuthenticated()).toBeTrue();

    await new Promise((resolve) => queueMicrotask(() => resolve(undefined)));

    const req = httpMock.expectOne('/api/v1/auth/me');
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-persistente-vexpay');
    req.flush({
      id: 'usr-1',
      email: 'tutor@talentus.app',
      fullName: 'Carlos Tutor',
      role: 'TUTOR',
      status: 'ACTIVE',
      isProfileCompleted: true
    });

    expect(authService.isAuthenticated()).toBeTrue();
    expect(authService.currentUser()?.role).toBe('TUTOR');
    expect(localStorage.getItem('talentus_token')).toBe('jwt-persistente-vexpay');
    expect(router.navigate).not.toHaveBeenCalledWith(['/login']);
  });

  it('debe cerrar sesión si el servidor responde 401 al validar el token', async () => {
    localStorage.setItem('talentus_token', 'jwt-expirado');

    const authService = TestBed.inject(AuthService);
    await new Promise((resolve) => queueMicrotask(() => resolve(undefined)));

    const req = httpMock.expectOne('/api/v1/auth/me');
    req.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    expect(authService.isAuthenticated()).toBeFalse();
    expect(localStorage.getItem('talentus_token')).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('no debe considerar verificado a un SCOUT en estado PENDING aunque su cuenta tenga status ACTIVE', () => {
    const authService = TestBed.inject(AuthService);

    authService.currentUser.set({
      id: 'scout-1',
      email: 'pending.scout@talentus.app',
      fullName: 'Scout Pendiente',
      role: 'SCOUT',
      status: 'ACTIVE',
      scoutVerificationStatus: 'PENDING'
    });

    expect(authService.isVerifiedScout()).toBeFalse();
    expect(authService.canAccessDirectory()).toBeFalse();

    authService.currentUser.set({
      id: 'scout-1',
      email: 'approved.scout@talentus.app',
      fullName: 'Scout Aprobado',
      role: 'SCOUT',
      status: 'ACTIVE',
      scoutVerificationStatus: 'APPROVED'
    });

    expect(authService.isVerifiedScout()).toBeTrue();
    expect(authService.canAccessDirectory()).toBeTrue();
  });

  it('debe marcar como PENDING_VERIFICATION y PENDING al completar perfil social como SCOUT', () => {
    const authService = TestBed.inject(AuthService);

    authService.completeProfile({
      role: 'SCOUT',
      phoneNumber: '+584141234567',
      organizationName: 'Club Test'
    }).subscribe();

    const req = httpMock.expectOne('/api/v1/auth/social/complete-profile');
    expect(req.request.method).toBe('POST');
    req.flush({
      token: 'jwt-scout-pending',
      tokenType: 'Bearer',
      expiresIn: 86400,
      userId: 'scout-2',
      email: 'oauth.scout@talentus.app',
      fullName: 'OAuth Scout',
      role: 'SCOUT'
    });

    expect(authService.currentUser()?.status).toBe('PENDING_VERIFICATION');
    expect(authService.currentUser()?.scoutVerificationStatus).toBe('PENDING');
    expect(authService.isVerifiedScout()).toBeFalse();
  });
});
