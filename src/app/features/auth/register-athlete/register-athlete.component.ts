import { Component, OnInit, inject } from '@angular/core';

import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { SportCatalogService } from '../../../core/services/sport-catalog.service';
import {
  TENNIS_BACKHAND_OPTIONS,
  TENNIS_MODALITY_OPTIONS,
  TENNIS_PLAY_STYLE_OPTIONS,
  TENNIS_SURFACE_OPTIONS,
  isTennisSport,
  sanitizeTennisAttributes
} from '../../../core/models/sport.model';
import { BrandLogoComponent } from '../../../shared/components/brand-logo/brand-logo.component';
import { AthleteTermsModalComponent } from './athlete-terms-modal/athlete-terms-modal.component';

@Component({
    selector: 'app-register-athlete',
    imports: [ReactiveFormsModule, RouterLink, BrandLogoComponent, AthleteTermsModalComponent],
    templateUrl: './register-athlete.component.html',
    styleUrl: './register-athlete.component.css'
})
export class RegisterAthleteComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private sportCatalogService = inject(SportCatalogService);
  private router = inject(Router);

  readonly availableSports = this.sportCatalogService.sports;

  currentStep: 1 | 2 = 1;
  isLoading = false;
  errorMessage: string | null = null;
  showTermsModal = false;

  calculatedAge: number | null = null;
  isUnderage = false;
  isFutureBirthDate = false;
  maxBirthDate: string = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  })();

  idDocumentFile: File | null = null;
  selfieFile: File | null = null;

  private readonly defaultFootballPositions = [
    { value: 'Portero', label: 'Portero' },
    { value: 'Defensa Central', label: 'Defensa Central' },
    { value: 'Lateral Derecho', label: 'Lateral Derecho' },
    { value: 'Lateral Izquierdo', label: 'Lateral Izquierdo' },
    { value: 'Mediocampista Defensivo', label: 'Mediocampista Defensivo' },
    { value: 'Mediocampista Central', label: 'Mediocampista Central' },
    { value: 'Mediocampista Ofensivo', label: 'Mediocampista Ofensivo' },
    { value: 'Extremo Derecho', label: 'Extremo Derecho' },
    { value: 'Extremo Izquierdo', label: 'Extremo Izquierdo' },
    { value: 'Delantero Centro', label: 'Delantero Centro' }
  ];

  get selectedSportCode(): string {
    return this.sportsForm.get('sportCode')?.value || 'FOOTBALL';
  }

  get isTennisSelected(): boolean {
    return isTennisSport(this.selectedSportCode);
  }

  readonly tennisBackhandOptions = TENNIS_BACKHAND_OPTIONS;
  readonly tennisSurfaceOptions = TENNIS_SURFACE_OPTIONS;
  readonly tennisModalityOptions = TENNIS_MODALITY_OPTIONS;
  readonly tennisPlayStyleOptions = TENNIS_PLAY_STYLE_OPTIONS;

  get positions(): { value: string; label: string }[] {
    const catalogPositions = this.sportCatalogService
      .getPositionsForSport(this.selectedSportCode)
      .map((p) => ({ value: p.name, label: p.name }));
    return catalogPositions.length > 0 ? catalogPositions : this.defaultFootballPositions;
  }

  get lateralityLabel(): string {
    return this.sportCatalogService.getLateralityLabel(this.selectedSportCode);
  }

  accountForm: FormGroup = this.fb.group({
    fullName: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    phoneNumber: ['', [Validators.required, Validators.maxLength(30)]],
    birthDate: ['', [Validators.required]],
    acceptTerms: [false, [Validators.requiredTrue]],
    acceptInstitutionalDiffusion: [false, [Validators.requiredTrue]]
  });

  sportsForm: FormGroup = this.fb.group({
    sportCode: ['FOOTBALL', [Validators.required]],
    primaryPosition: ['Delantero Centro', [Validators.required]],
    secondaryPosition: [''],
    preferredFoot: ['DERECHO', [Validators.required]],
    tennisBackhandType: [''],
    tennisPreferredSurface: [''],
    tennisPlayModality: [''],
    tennisPlayStyle: [''],
    tennisUtrRanking: [null, [Validators.min(1), Validators.max(16.5)]],
    tennisFederationRanking: ['', [Validators.maxLength(80)]],
    gender: ['MALE', [Validators.required]],
    nationality: ['Venezolana', [Validators.required]],
    currentClubName: [''],
    heightCm: [null, [Validators.min(100), Validators.max(230)]],
    weightKg: [null, [Validators.min(30), Validators.max(150)]],
    bio: ['', [Validators.maxLength(1000)]],
    idDocumentType: ['V'],
    idDocumentNumber: ['']
  });

  ngOnInit(): void {
    this.sportCatalogService.loadSports().subscribe();
  }

  selectSport(sportCode: string): void {
    if (!sportCode || this.selectedSportCode === sportCode) {
      return;
    }
    this.sportsForm.patchValue({ sportCode });
    const primaryCtrl = this.sportsForm.get('primaryPosition');
    if (isTennisSport(sportCode)) {
      primaryCtrl?.clearValidators();
      this.sportsForm.patchValue({ primaryPosition: 'Tennis', secondaryPosition: '' });
    } else {
      primaryCtrl?.setValidators([Validators.required]);
      const nextPositions = this.positions.map((p) => p.value);
      const currentPrimary = primaryCtrl?.value;
      if (!nextPositions.includes(currentPrimary) || currentPrimary === 'Tennis') {
        this.sportsForm.patchValue({ primaryPosition: nextPositions[0] || '' });
      }
      this.sportsForm.patchValue({ secondaryPosition: '' });
    }
    primaryCtrl?.updateValueAndValidity();
  }

  onBirthDateChange(): void {
    const value = this.accountForm.get('birthDate')?.value;
    if (!value) {
      this.calculatedAge = null;
      this.isUnderage = false;
      this.isFutureBirthDate = false;
      return;
    }

    const birthDate = new Date(value + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (birthDate >= today) {
      this.isFutureBirthDate = true;
      this.isUnderage = false;
      this.calculatedAge = null;
      this.errorMessage = 'La fecha de nacimiento no puede ser futura ni igual a la fecha actual.';
      return;
    }

    this.isFutureBirthDate = false;
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }

    this.calculatedAge = age;
    this.isUnderage = age < 18;
    if (this.isUnderage) {
      this.errorMessage = 'Los atletas menores de 18 años deben ser registrados y representados por su tutor legal bajo la LOPNNA.';
    } else {
      this.errorMessage = null;
    }
  }

  goToStep2(): void {
    this.accountForm.markAllAsTouched();
    this.onBirthDateChange();

    if (this.isFutureBirthDate) {
      this.errorMessage = 'La fecha de nacimiento no puede ser futura ni igual a la fecha actual.';
      return;
    }

    if (this.isUnderage) {
      this.errorMessage = 'Los atletas menores de 18 años deben ser registrados y representados por su tutor legal bajo la LOPNNA.';
      return;
    }

    if (this.accountForm.invalid) {
      this.errorMessage = 'Por favor completa todos los campos requeridos y acepta los términos legales.';
      return;
    }

    this.errorMessage = null;
    this.currentStep = 2;
  }

  goToStep1(): void {
    this.currentStep = 1;
    this.errorMessage = null;
  }

  onIdDocumentSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.idDocumentFile = input.files[0];
    }
  }

  onSelfieSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.selfieFile = input.files[0];
    }
  }

  onSubmit(): void {
    if (this.accountForm.invalid || this.sportsForm.invalid || this.isUnderage) {
      this.errorMessage = 'Por favor verifica la información ingresada antes de enviar.';
      return;
    }

    this.isLoading = true;
    this.errorMessage = null;

    const formData = new FormData();
    const acc = this.accountForm.value;
    const spt = this.sportsForm.value;

    formData.append('fullName', acc.fullName);
    formData.append('email', acc.email);
    formData.append('password', acc.password);
    formData.append('phoneNumber', acc.phoneNumber);
    formData.append('birthDate', acc.birthDate);
    formData.append('acceptTerms', String(acc.acceptTerms));
    formData.append('acceptInstitutionalDiffusion', String(acc.acceptInstitutionalDiffusion));

    const isTennis = isTennisSport(spt.sportCode);
    formData.append('sportCode', spt.sportCode || 'FOOTBALL');
    formData.append('primaryPosition', isTennis ? 'Tennis' : spt.primaryPosition);
    if (!isTennis && spt.secondaryPosition) formData.append('secondaryPosition', spt.secondaryPosition);
    formData.append('preferredFoot', spt.preferredFoot);
    if (isTennis) {
      const tennisAttrs = sanitizeTennisAttributes({
        backhandType: spt.tennisBackhandType,
        preferredSurface: spt.tennisPreferredSurface,
        playModality: spt.tennisPlayModality,
        playStyle: spt.tennisPlayStyle,
        utrRanking: spt.tennisUtrRanking,
        federationRanking: spt.tennisFederationRanking
      });
      if (tennisAttrs) {
        formData.append('sportAttributesJson', JSON.stringify(tennisAttrs));
      }
    }
    formData.append('gender', spt.gender);
    formData.append('nationality', spt.nationality);
    if (spt.currentClubName) formData.append('currentClubName', spt.currentClubName);
    if (spt.heightCm) formData.append('heightCm', String(spt.heightCm));
    if (spt.weightKg) formData.append('weightKg', String(spt.weightKg));
    if (spt.bio) formData.append('bio', spt.bio);

    if (spt.idDocumentType) formData.append('idDocumentType', spt.idDocumentType);
    if (spt.idDocumentNumber) formData.append('idDocumentNumber', spt.idDocumentNumber);
    if (this.idDocumentFile) formData.append('idDocumentFile', this.idDocumentFile);
    if (this.selfieFile) formData.append('selfieFile', this.selfieFile);

    this.authService.registerAdultAthlete(formData).subscribe({
      next: () => {
        this.isLoading = false;
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.isLoading = false;
        if (err.status === 409) {
          this.errorMessage = 'Este correo electrónico ya se encuentra registrado. Inicia sesión o recupera tu contraseña.';
        } else if (err.error?.message) {
          this.errorMessage = err.error.message;
        } else {
          this.errorMessage = 'Ocurrió un error al procesar tu registro. Por favor intenta nuevamente.';
        }
      }
    });
  }

  openTermsModal(): void {
    this.showTermsModal = true;
  }

  closeTermsModal(): void {
    this.showTermsModal = false;
  }
}
