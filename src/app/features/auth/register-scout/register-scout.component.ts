import { Component, OnInit, inject } from '@angular/core';

import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { AthleteService } from '../../../core/services/athlete.service';
import { SportCatalogService } from '../../../core/services/sport-catalog.service';
import { ClubDto } from '../../../core/models/athlete.model';
import { BrandLogoComponent } from '../../../shared/components/brand-logo/brand-logo.component';
import { WebcamSelfieCaptureComponent } from '../../../shared/components/webcam-selfie-capture/webcam-selfie-capture.component';
import { ScoutTermsModalComponent } from './scout-terms-modal/scout-terms-modal.component';

@Component({
    selector: 'app-register-scout',
    imports: [ReactiveFormsModule, RouterLink, BrandLogoComponent, WebcamSelfieCaptureComponent, ScoutTermsModalComponent],
    templateUrl: './register-scout.component.html',
    styleUrl: './register-scout.component.css'
})
export class RegisterScoutComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private athleteService = inject(AthleteService);
  private sportCatalogService = inject(SportCatalogService);
  private router = inject(Router);

  readonly availableSports = this.sportCatalogService.sports;
  selectedSportCodes: string[] = ['FOOTBALL'];
  sportsError: string | null = null;

  registerForm: FormGroup;
  selectedFile: File | null = null;
  fileError: string | null = null;
  isDragging = false;

  selectedIdDocumentFile: File | null = null;
  idDocumentFileError: string | null = null;
  isIdDocumentDragging = false;

  selectedSelfieFile: File | null = null;
  selfieError: string | null = null;

  isLoading = false;
  isLoadingClubs = false;
  clubs: ClubDto[] = [];
  errorMessage: string | null = null;
  conflictEmail: string | null = null;
  showCustomRoleInput = false;
  showTermsModal = false;

  readonly scoutRoles = [
    'Reclutador Oficial',
    'Director Deportivo',
    'Agente Deportivo / Intermediario Oficial',
    'Entrenador Principal',
    'Analista de Rendimiento',
    'Otro'
  ];

  readonly identityDocTypes = [
    'Cédula de Identidad',
    'Pasaporte',
    'DNI'
  ];

  readonly authorizedCountries = [
    'Venezuela',
    'Colombia',
    'Chile',
    'Perú',
    'Ecuador',
    'Bolivia'
  ];

  constructor() {
    this.registerForm = this.fb.group({
      fullName: ['', [Validators.required, Validators.maxLength(150)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
      password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(100)]],
      phoneNumber: ['', [Validators.required, Validators.pattern(/^\+[1-9]\d{7,14}$/)]],
      idDocumentType: ['Cédula de Identidad', [Validators.required, Validators.maxLength(30)]],
      idDocumentNumber: ['', [Validators.required, Validators.maxLength(50)]],
      organizationSelect: ['', [Validators.required]],
      organizationName: ['', [Validators.maxLength(150)]],
      organizationClubId: [''],
      customClubName: ['', [Validators.maxLength(150)]],
      customClubCity: ['', [Validators.maxLength(100)]],
      customClubState: ['', [Validators.maxLength(100)]],
      customClubCountry: ['Venezuela', [Validators.maxLength(100)]],
      scoutRole: ['', [Validators.required, Validators.maxLength(100)]],
      customScoutRole: ['', [Validators.maxLength(100)]],
      linkedinUrl: ['', [Validators.maxLength(255)]],
      acceptTerms: [false, [Validators.requiredTrue]]
    });
  }

  openTermsModal(event?: Event): void {
    if (event) {
      event.preventDefault();
    }
    this.showTermsModal = true;
  }

  closeTermsModal(): void {
    this.showTermsModal = false;
  }

  onAcceptTermsFromModal(): void {
    this.registerForm.patchValue({ acceptTerms: true });
    this.registerForm.get('acceptTerms')?.markAsTouched();
    this.showTermsModal = false;
  }

  get isOtherOrganizationSelected(): boolean {
    return this.registerForm.get('organizationSelect')?.value === 'OTHER';
  }

  get isIndependentSelected(): boolean {
    return this.registerForm.get('organizationSelect')?.value === 'INDEPENDENT';
  }

  get verifiedClubs(): ClubDto[] {
    return this.clubs.filter(c => c.verifiedOfficial !== false);
  }

  ngOnInit(): void {
    this.sportCatalogService.loadSports().subscribe();
    this.loadClubs();
    this.setupOrganizationListener();
  }

  toggleSport(code: string): void {
    if (this.selectedSportCodes.includes(code)) {
      this.selectedSportCodes = this.selectedSportCodes.filter((c) => c !== code);
    } else {
      const catalogOrder = this.availableSports().map((s) => s.code);
      const next = [...this.selectedSportCodes, code];
      this.selectedSportCodes = catalogOrder.length > 0
        ? catalogOrder.filter((c) => next.includes(c))
        : next;
    }
    this.sportsError = this.selectedSportCodes.length === 0
      ? 'Debes seleccionar al menos una disciplina deportiva de interés.'
      : null;
  }

  isSportSelected(code: string): boolean {
    return this.selectedSportCodes.includes(code);
  }

  loadClubs(): void {
    this.isLoadingClubs = true;
    this.athleteService.getClubs().subscribe({
      next: (clubs) => {
        this.clubs = clubs || [];
        this.isLoadingClubs = false;
      },
      error: () => {
        this.isLoadingClubs = false;
      }
    });
  }

  private setupOrganizationListener(): void {
    this.registerForm.get('organizationSelect')?.valueChanges.subscribe((val) => {
      const customName = this.registerForm.get('customClubName');
      const customCity = this.registerForm.get('customClubCity');
      const customState = this.registerForm.get('customClubState');
      const customCountry = this.registerForm.get('customClubCountry');

      if (val === 'OTHER') {
        customName?.setValidators([Validators.required, Validators.maxLength(150)]);
        customCity?.setValidators([Validators.required, Validators.maxLength(100)]);
        customState?.setValidators([Validators.required, Validators.maxLength(100)]);
        customCountry?.setValidators([Validators.required, Validators.maxLength(100)]);
        this.registerForm.patchValue({
          organizationClubId: '',
          organizationName: customName?.value || ''
        });
      } else if (val === 'INDEPENDENT') {
        customName?.clearValidators();
        customCity?.clearValidators();
        customState?.clearValidators();
        customCountry?.clearValidators();
        customName?.setValue('');
        customCity?.setValue('');
        customState?.setValue('');
        customCountry?.setValue('Venezuela');
        this.registerForm.patchValue({
          organizationClubId: '',
          organizationName: 'Agente Independiente'
        });
      } else if (val) {
        const selectedClub = this.clubs.find(c => c.id === val);
        customName?.clearValidators();
        customCity?.clearValidators();
        customState?.clearValidators();
        customCountry?.clearValidators();
        customName?.setValue('');
        customCity?.setValue('');
        customState?.setValue('');
        customCountry?.setValue('Venezuela');
        this.registerForm.patchValue({
          organizationClubId: val,
          organizationName: selectedClub ? selectedClub.name : ''
        });
      }

      customName?.updateValueAndValidity();
      customCity?.updateValueAndValidity();
      customState?.updateValueAndValidity();
      customCountry?.updateValueAndValidity();
    });
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.registerForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  onRoleChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    if (select.value === 'Otro') {
      this.showCustomRoleInput = true;
      this.registerForm.get('customScoutRole')?.setValidators([Validators.required, Validators.maxLength(100)]);
    } else {
      this.showCustomRoleInput = false;
      this.registerForm.get('customScoutRole')?.clearValidators();
      this.registerForm.get('customScoutRole')?.setValue('');
    }
    this.registerForm.get('customScoutRole')?.updateValueAndValidity();
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;
  }

  onFileDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;
    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.validateAndSetFile(files[0]);
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.validateAndSetFile(input.files[0]);
    }
  }

  private validateAndSetFile(file: File): void {
    this.fileError = null;
    const allowedExtensions = ['.pdf', '.png', '.jpg', '.jpeg'];
    const fileName = file.name.toLowerCase();
    const hasValidExtension = allowedExtensions.some(ext => fileName.endsWith(ext));

    if (!hasValidExtension) {
      this.fileError = 'Formato no soportado. Debe ser un archivo PDF, PNG o JPG.';
      this.selectedFile = null;
      return;
    }

    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      this.fileError = 'El archivo supera el tamaño máximo permitido de 10 MB.';
      this.selectedFile = null;
      return;
    }

    this.selectedFile = file;
  }

  removeFile(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.selectedFile = null;
    this.fileError = null;
  }

  onIdDocumentSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      this.validateAndSetIdDocumentFile(input.files[0]);
    }
  }

  onIdDocumentDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isIdDocumentDragging = true;
  }

  onIdDocumentDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isIdDocumentDragging = false;
  }

  onIdDocumentDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isIdDocumentDragging = false;
    if (event.dataTransfer?.files && event.dataTransfer.files[0]) {
      this.validateAndSetIdDocumentFile(event.dataTransfer.files[0]);
    }
  }

  private validateAndSetIdDocumentFile(file: File): void {
    this.idDocumentFileError = null;
    const allowedExtensions = ['.pdf', '.png', '.jpg', '.jpeg'];
    const fileName = file.name.toLowerCase();
    const hasValidExtension = allowedExtensions.some(ext => fileName.endsWith(ext));

    if (!hasValidExtension) {
      this.idDocumentFileError = 'Formato no soportado. Debe ser un archivo PDF, PNG o JPG.';
      this.selectedIdDocumentFile = null;
      return;
    }

    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      this.idDocumentFileError = 'El archivo supera el tamaño máximo permitido de 10 MB.';
      this.selectedIdDocumentFile = null;
      return;
    }

    this.selectedIdDocumentFile = file;
  }

  removeIdDocumentFile(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.selectedIdDocumentFile = null;
    this.idDocumentFileError = null;
  }

  onSelfieCaptured(file: File): void {
    this.selectedSelfieFile = file;
    this.selfieError = null;
  }

  onSelfieCleared(): void {
    this.selectedSelfieFile = null;
  }

  onSubmit(): void {
    if (this.selectedSportCodes.length === 0) {
      this.sportsError = 'Debes seleccionar al menos una disciplina deportiva de interés.';
    }
    if (
      this.registerForm.invalid ||
      this.selectedSportCodes.length === 0 ||
      !this.selectedFile ||
      !this.selectedIdDocumentFile ||
      !this.selectedSelfieFile
    ) {
      this.registerForm.markAllAsTouched();
      if (!this.selectedFile) {
        this.fileError = 'Es obligatorio consignar un documento probatorio o credencial deportiva.';
      }
      if (!this.selectedIdDocumentFile) {
        this.idDocumentFileError = 'Es obligatorio adjuntar la copia de tu documento de identidad oficial.';
      }
      if (!this.selectedSelfieFile) {
        this.selfieError = 'Es obligatoria la captura de tu fotografía selfie en vivo con el documento.';
      }
      return;
    }

    this.isLoading = true;
    this.errorMessage = null;
    this.conflictEmail = null;

    const roleValue = this.showCustomRoleInput
      ? this.registerForm.get('customScoutRole')?.value?.trim()
      : this.registerForm.get('scoutRole')?.value;

    const orgSelectValue = this.registerForm.get('organizationSelect')?.value;
    const isOther = orgSelectValue === 'OTHER';
    const isIndep = orgSelectValue === 'INDEPENDENT';

    let orgNameValue = this.registerForm.get('organizationName')?.value?.trim();
    let orgClubIdValue = this.registerForm.get('organizationClubId')?.value;

    if (isOther) {
      orgNameValue = this.registerForm.get('customClubName')?.value?.trim();
      orgClubIdValue = null;
    } else if (isIndep) {
      orgNameValue = 'Agente Independiente';
      orgClubIdValue = null;
    } else if (orgSelectValue && orgSelectValue !== '') {
      orgClubIdValue = orgSelectValue;
      const club = this.clubs.find(c => c.id === orgSelectValue);
      if (club) {
        orgNameValue = club.name;
      }
    }

    const formData = new FormData();
    formData.append('fullName', this.registerForm.get('fullName')?.value?.trim());
    formData.append('email', this.registerForm.get('email')?.value?.trim());
    formData.append('password', this.registerForm.get('password')?.value);
    formData.append('phoneNumber', this.registerForm.get('phoneNumber')?.value?.trim());

    if (orgNameValue) {
      formData.append('organizationName', orgNameValue);
    }
    if (orgClubIdValue) {
      formData.append('organizationClubId', orgClubIdValue);
    }
    if (isOther) {
      const city = this.registerForm.get('customClubCity')?.value?.trim();
      const state = this.registerForm.get('customClubState')?.value?.trim();
      const country = this.registerForm.get('customClubCountry')?.value?.trim();
      if (city) formData.append('customClubCity', city);
      if (state) formData.append('customClubState', state);
      if (country) formData.append('customClubCountry', country);
    }

    formData.append('scoutRole', roleValue);

    const linkedin = this.registerForm.get('linkedinUrl')?.value;
    if (linkedin && linkedin.trim()) {
      formData.append('linkedinUrl', linkedin.trim());
    }

    formData.append('credentialsFile', this.selectedFile);
    formData.append('idDocumentType', this.registerForm.get('idDocumentType')?.value || 'Cédula de Identidad');
    formData.append('idDocumentNumber', this.registerForm.get('idDocumentNumber')?.value?.trim());
    formData.append('idDocumentFile', this.selectedIdDocumentFile);
    formData.append('selfieFile', this.selectedSelfieFile);
    formData.append('acceptTerms', 'true');
    for (const sportCode of this.selectedSportCodes) {
      formData.append('interestedSportCodes', sportCode);
    }

    const email = this.registerForm.get('email')?.value?.trim();
    const finalDisplayOrg = orgNameValue || 'Agente Independiente';

    this.authService.registerScout(formData).subscribe({
      next: () => {
        this.isLoading = false;
        this.router.navigate(['/auth/scout-pending-audit'], {
          queryParams: {
            email,
            org: finalDisplayOrg
          }
        });
      },
      error: (err) => {
        this.isLoading = false;
        if (err.status === 409) {
          this.conflictEmail = email;
          this.errorMessage = 'Ya existe un usuario registrado con este correo electrónico.';
        } else if (err.status === 400) {
          this.errorMessage = err.error?.message || 'Los datos suministrados no son válidos. Por favor revisa los campos señalados.';
        } else {
          this.errorMessage = err.error?.message || 'Ocurrió un error al procesar tu postulación. Por favor intenta nuevamente.';
        }
      }
    });
  }
}
