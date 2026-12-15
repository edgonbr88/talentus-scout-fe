import { Component, HostListener, OnDestroy, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { CommonModule, DOCUMENT, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminHeaderComponent } from '../../../shared/components/admin-header/admin-header.component';
import { AdminClubService } from '../../../core/services/admin-club.service';
import { SportCatalogService } from '../../../core/services/sport-catalog.service';
import {
  AdminClub,
  ClubStats,
  CreateClubPayload,
  UpdateClubPayload
} from '../../../core/models/admin-club.model';

@Component({
    selector: 'app-admin-clubs',
    imports: [CommonModule, FormsModule, AdminHeaderComponent],
    templateUrl: './admin-clubs.component.html',
    styleUrls: ['./admin-clubs.component.css']
})
export class AdminClubsComponent implements OnInit, OnDestroy {
  private adminClubService = inject(AdminClubService);
  private sportCatalogService = inject(SportCatalogService);
  private document = inject(DOCUMENT);
  private platformId = inject(PLATFORM_ID);

  // Catálogo multideporte
  readonly availableSports = this.sportCatalogService.sports;

  // Estados Reactivos con Signals
  readonly clubs = signal<AdminClub[]>([]);
  readonly stats = signal<ClubStats>({
    totalClubs: 0,
    verifiedClubs: 0,
    pendingClubs: 0,
    totalAffiliatedAthletes: 0
  });

  readonly isLoading = signal<boolean>(true);
  readonly isProcessing = signal<boolean>(false);
  readonly processingId = signal<string | null>(null);

  // Filtros y Búsqueda
  searchQuery = '';
  readonly currentFilter = signal<'ALL' | 'VERIFIED' | 'PENDING_VERIFICATION'>('ALL');
  readonly selectedSportFilter = signal<string>('ALL');

  // Paginación
  currentPage = 0;
  readonly pageSize = 20;
  readonly totalElements = signal<number>(0);
  readonly totalPages = signal<number>(0);

  // Feedback y Notificaciones
  readonly feedback = signal<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal Crear / Editar Club
  readonly isEditModalOpen = signal<boolean>(false);
  readonly editingClub = signal<AdminClub | null>(null);
  formName = '';
  formFederationCode = '';
  formCity = '';
  formState = '';
  formCountry = 'Venezuela';
  formLogoUrl = '';
  formVerifiedOfficial = false;
  readonly formSportCodes = signal<string[]>(['FOOTBALL']);
  selectedLogoFile: File | null = null;
  readonly logoPreview = signal<string | null>(null);
  readonly formError = signal<string | null>(null);

  // Modal Confirmación de Eliminación con Política de Integridad
  readonly isDeleteModalOpen = signal<boolean>(false);
  readonly clubToDelete = signal<AdminClub | null>(null);

  ngOnInit(): void {
    this.sportCatalogService.loadSports().subscribe();
    this.loadStats();
    this.loadClubs();
  }

  ngOnDestroy(): void {
    this.setBodyScrollLocked(false);
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isEditModalOpen() && !this.isProcessing()) {
      this.closeEditModal();
    } else if (this.isDeleteModalOpen() && !this.isProcessing()) {
      this.closeDeleteModal();
    }
  }

  loadStats(): void {
    this.adminClubService.getStats().subscribe({
      next: (data) => this.stats.set(data),
      error: (err) => console.error('Error al cargar KPIs de clubes:', err)
    });
  }

  loadClubs(page = 0): void {
    this.isLoading.set(true);
    this.currentPage = page;

    const sportParam = this.selectedSportFilter() !== 'ALL' ? this.selectedSportFilter() : undefined;

    this.adminClubService
      .getClubs(this.searchQuery, this.currentFilter(), this.currentPage, this.pageSize, sportParam)
      .subscribe({
        next: (pageData) => {
          this.clubs.set(pageData.content);
          this.totalElements.set(pageData.totalElements);
          this.totalPages.set(pageData.totalPages);
          this.isLoading.set(false);
        },
        error: (err) => {
          this.isLoading.set(false);
          this.showFeedback('error', 'Error al cargar los clubes: ' + (err.error?.message || err.message));
        }
      });
  }

  onSearchChange(): void {
    this.loadClubs(0);
  }

  setFilter(filter: 'ALL' | 'VERIFIED' | 'PENDING_VERIFICATION'): void {
    this.currentFilter.set(filter);
    this.loadClubs(0);
  }

  onSportFilterChange(sportCode: string): void {
    this.selectedSportFilter.set(sportCode || 'ALL');
    this.loadClubs(0);
  }

  toggleFormSport(code: string): void {
    this.formSportCodes.update((current) => {
      if (current.includes(code)) {
        return current.filter((c) => c !== code);
      }
      const ordered = this.availableSports()
        .map((s) => s.code)
        .filter((c) => c === code || current.includes(c));
      return ordered.length > 0 ? ordered : [...current, code];
    });
    if (this.formSportCodes().length > 0 && this.formError()?.includes('disciplina deportiva')) {
      this.formError.set(null);
    }
  }

  isFormSportSelected(code: string): boolean {
    return this.formSportCodes().includes(code);
  }

  getClubSportLabels(club: AdminClub): string[] {
    if (club.sportNames && club.sportNames.length > 0) {
      return club.sportNames;
    }
    if (club.sportCodes && club.sportCodes.length > 0) {
      return club.sportCodes.map((code) => this.sportCatalogService.getSportName(code));
    }
    return ['Fútbol'];
  }

  // Toggle de Verificación Oficial en 1 Clic
  toggleVerification(club: AdminClub): void {
    if (this.isProcessing()) return;

    this.isProcessing.set(true);
    this.processingId.set(club.id);

    const targetStatus = !club.verifiedOfficial;

    this.adminClubService.toggleVerification(club.id, targetStatus).subscribe({
      next: (updatedClub) => {
        this.clubs.update(list => list.map(c => c.id === updatedClub.id ? updatedClub : c));
        this.loadStats();
        this.isProcessing.set(false);
        this.processingId.set(null);
        this.showFeedback('success', `Club '${updatedClub.name}' ${updatedClub.verifiedOfficial ? 'verificado como oficial' : 'cambiado a pendiente'}.`);
      },
      error: (err) => {
        this.isProcessing.set(false);
        this.processingId.set(null);
        this.showFeedback('error', 'Error al alternar verificación: ' + (err.error?.message || err.message));
      }
    });
  }

  // Apertura de Modal Crear
  openCreateModal(): void {
    this.editingClub.set(null);
    this.formName = '';
    this.formFederationCode = '';
    this.formCity = '';
    this.formState = '';
    this.formCountry = 'Venezuela';
    this.formLogoUrl = '';
    this.formVerifiedOfficial = true; // Por defecto true al ser creado por admin
    this.formSportCodes.set(['FOOTBALL']);
    this.selectedLogoFile = null;
    this.logoPreview.set(null);
    this.formError.set(null);
    this.isEditModalOpen.set(true);
    this.setBodyScrollLocked(true);
  }

  // Apertura de Modal Editar
  openEditModal(club: AdminClub): void {
    this.editingClub.set(club);
    this.formName = club.name;
    this.formFederationCode = club.federationCode || '';
    this.formCity = club.city;
    this.formState = club.state;
    this.formCountry = club.country || 'Venezuela';
    this.formLogoUrl = club.logoUrl || '';
    this.formVerifiedOfficial = club.verifiedOfficial;
    this.formSportCodes.set(
      club.sportCodes && club.sportCodes.length > 0 ? [...club.sportCodes] : ['FOOTBALL']
    );
    this.selectedLogoFile = null;
    this.logoPreview.set(club.logoUrl || null);
    this.formError.set(null);
    this.isEditModalOpen.set(true);
    this.setBodyScrollLocked(true);
  }

  closeEditModal(): void {
    this.isEditModalOpen.set(false);
    this.editingClub.set(null);
    this.selectedLogoFile = null;
    this.setBodyScrollLocked(false);
  }

  onLogoFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      const validTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
      if (!validTypes.includes(file.type) && !file.name.endsWith('.svg')) {
        this.formError.set('Formato de escudo no válido. Permitidos: PNG, JPG, WEBP, SVG.');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        this.formError.set('El archivo de imagen no puede exceder los 5MB.');
        return;
      }
      this.selectedLogoFile = file;
      this.formError.set(null);

      // Previsualización local
      const reader = new FileReader();
      reader.onload = () => this.logoPreview.set(reader.result as string);
      reader.readAsDataURL(file);
    }
  }

  saveClub(): void {
    if (!this.formName.trim()) {
      this.formError.set('El nombre del club u organización es obligatorio.');
      return;
    }
    if (!this.formCity.trim() || !this.formState.trim()) {
      this.formError.set('La ciudad y el estado son campos obligatorios.');
      return;
    }
    if (this.formSportCodes().length === 0) {
      this.formError.set('Debe seleccionar al menos una disciplina deportiva.');
      return;
    }

    this.isProcessing.set(true);
    this.formError.set(null);

    const club = this.editingClub();

    if (club) {
      // Actualizar existente
      const payload: UpdateClubPayload = {
        name: this.formName.trim(),
        federationCode: this.formFederationCode.trim() || undefined,
        city: this.formCity.trim(),
        state: this.formState.trim(),
        country: this.formCountry.trim() || 'Venezuela',
        logoUrl: this.formLogoUrl.trim() || undefined,
        verifiedOfficial: this.formVerifiedOfficial,
        sportCodes: [...this.formSportCodes()]
      };

      this.adminClubService.updateClub(club.id, payload).subscribe({
        next: (updated) => {
          if (this.selectedLogoFile) {
            this.uploadLogoAndFinalize(updated.id);
          } else {
            this.finishSave('Club actualizado exitosamente.');
          }
        },
        error: (err) => {
          this.isProcessing.set(false);
          this.formError.set(err.error?.message || 'Error al actualizar el club.');
        }
      });
    } else {
      // Crear nuevo
      const payload: CreateClubPayload = {
        name: this.formName.trim(),
        federationCode: this.formFederationCode.trim() || undefined,
        city: this.formCity.trim(),
        state: this.formState.trim(),
        country: this.formCountry.trim() || 'Venezuela',
        logoUrl: this.formLogoUrl.trim() || undefined,
        verifiedOfficial: this.formVerifiedOfficial,
        sportCodes: [...this.formSportCodes()]
      };

      this.adminClubService.createClub(payload).subscribe({
        next: (created) => {
          if (this.selectedLogoFile) {
            this.uploadLogoAndFinalize(created.id);
          } else {
            this.finishSave('Club creado exitosamente.');
          }
        },
        error: (err) => {
          this.isProcessing.set(false);
          this.formError.set(err.error?.message || 'Error al registrar el club.');
        }
      });
    }
  }

  private uploadLogoAndFinalize(clubId: string): void {
    if (!this.selectedLogoFile) return;

    this.adminClubService.uploadLogo(clubId, this.selectedLogoFile).subscribe({
      next: () => {
        this.finishSave('Club guardado y escudo actualizado con éxito.');
      },
      error: (err) => {
        this.finishSave('Club guardado, pero ocurrió un detalle con el escudo: ' + (err.error?.message || err.message));
      }
    });
  }

  private finishSave(message: string): void {
    this.isProcessing.set(false);
    this.closeEditModal();
    this.loadClubs(this.currentPage);
    this.loadStats();
    this.showFeedback('success', message);
  }

  // Modal y Acción de Eliminación Segura
  openDeleteModal(club: AdminClub): void {
    this.clubToDelete.set(club);
    this.isDeleteModalOpen.set(true);
    this.setBodyScrollLocked(true);
  }

  closeDeleteModal(): void {
    this.isDeleteModalOpen.set(false);
    this.clubToDelete.set(null);
    this.setBodyScrollLocked(false);
  }

  private setBodyScrollLocked(locked: boolean): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.document.body.style.overflow = locked ? 'hidden' : '';
  }

  confirmDelete(): void {
    const club = this.clubToDelete();
    if (!club || this.isProcessing()) return;

    this.isProcessing.set(true);
    this.processingId.set(club.id);

    this.adminClubService.deleteClub(club.id).subscribe({
      next: () => {
        this.isProcessing.set(false);
        this.processingId.set(null);
        this.closeDeleteModal();
        this.loadClubs(this.currentPage);
        this.loadStats();
        this.showFeedback('success', `Club '${club.name}' eliminado. Los atletas asociados pasaron a independientes y los scouts fueron revocados a subsanación.`);
      },
      error: (err) => {
        this.isProcessing.set(false);
        this.processingId.set(null);
        this.showFeedback('error', 'Error al eliminar el club: ' + (err.error?.message || err.message));
      }
    });
  }

  showFeedback(type: 'success' | 'error', text: string): void {
    this.feedback.set({ type, text });
    setTimeout(() => {
      if (this.feedback()?.text === text) {
        this.feedback.set(null);
      }
    }, 6000);
  }

  getInitials(name: string): string {
    if (!name) return 'CL';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
}
