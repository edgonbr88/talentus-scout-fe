import { Component, DestroyRef, OnInit, inject, signal, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, merge } from 'rxjs';
import { ScoutDirectoryService } from '../../core/services/scout-directory.service';
import { ScoutNetworkService } from '../../core/services/scout-network.service';
import { SportCatalogService } from '../../core/services/sport-catalog.service';
import { VideoUploadService } from '../../core/services/video-upload.service';
import { AuthService } from '../../core/auth/auth.service';
import {
  SportDto,
  TENNIS_BACKHAND_OPTIONS,
  TENNIS_SURFACE_OPTIONS,
  formatTennisBackhandLabel,
  formatTennisModalityLabel,
  formatTennisPlayStyleLabel,
  formatTennisSurfaceLabel,
  isTennisSport
} from '../../core/models/sport.model';
import { PageResponse, ScoutDirectoryAthleteItem, ScoutDirectoryFilters } from '../../core/models/scout-directory.model';
import { VideoPlayerComponent } from '../../shared/components/video-player/video-player.component';
import { PaymentInvitationModalComponent } from '../../shared/components/payment-invitation-modal/payment-invitation-modal.component';
import { PaymentInvitationResponse } from '../../core/services/payment-invitation.service';
import { MediaUrlPipe } from '../../core/pipes/media-url.pipe';

@Component({
    selector: 'app-scout-directory',
    imports: [CommonModule, RouterLink, FormsModule, VideoPlayerComponent, PaymentInvitationModalComponent, MediaUrlPipe],
    templateUrl: './scout-directory.component.html',
    styleUrls: ['./scout-directory.component.css']
})
export class ScoutDirectoryComponent implements OnInit {
  private directoryService = inject(ScoutDirectoryService);
  private scoutNetworkService = inject(ScoutNetworkService);
  private sportCatalogService = inject(SportCatalogService);
  private videoUploadService = inject(VideoUploadService);
  private destroyRef = inject(DestroyRef);
  authService = inject(AuthService);

  readonly availableSports = this.sportCatalogService.sports;

  private searchInput$ = new Subject<string>();
  private searchImmediate$ = new Subject<string>();
  private numericFilter$ = new Subject<void>();

  // Estados Reactivos con Signals
  athletes = signal<ScoutDirectoryAthleteItem[]>([]);
  totalElements = signal<number>(0);
  totalPages = signal<number>(0);
  currentPage = signal<number>(0);
  pageSize = signal<number>(12);
  isLoading = signal<boolean>(false);
  hasError = signal<boolean>(false);

  // Estado de Contacto Seguro WhatsApp
  contactingAthleteId = signal<string | null>(null);

  // Modal de Reproducción Rápida
  activeVideoModal = signal<ScoutDirectoryAthleteItem | null>(null);
  modalClubLogoFailed = signal<boolean>(false);
  downloadingVideoId = signal<string | null>(null);
  modalDownloadFeedback = signal<{ type: 'info' | 'error'; text: string } | null>(null);

  // Control reactivo de escudos de club con error de carga
  failedClubLogos = signal<Set<string>>(new Set<string>());

  // Panel de Filtros Desplegable
  showAdvancedFilters = signal<boolean>(false);

  // Filtros seleccionados
  searchQuery = signal<string>('');
  selectedSport = signal<string>('');
  selectedBirthYear = signal<number | null>(null);
  selectedBirthYearFrom = signal<number | null>(null);
  selectedBirthYearTo = signal<number | null>(null);
  birthYearFromInput = signal<string>('');
  birthYearToInput = signal<string>('');
  selectedPosition = signal<string>('');
  selectedFoot = signal<string>('');
  selectedBackhandType = signal<string>('');
  selectedPreferredSurface = signal<string>('');
  selectedResidenceCountry = signal<string>('');
  minHeightCm = signal<number | null>(null);
  maxHeightCm = signal<number | null>(null);
  minWeightKg = signal<number | null>(null);
  maxWeightKg = signal<number | null>(null);
  filterOnlyWithVideo = signal<boolean>(false);
  filterOnlyEuropeanPassport = signal<boolean>(false);
  selectedPaymentStatus = signal<'ALL' | 'PAID' | 'UNPAID'>('ALL');
  inviteModalAthlete = signal<ScoutDirectoryAthleteItem | null>(null);

  // Modal de gestión rápida de deportes de interés del scout (TS-96)
  isSportsModalOpen = signal<boolean>(false);
  editingSportCodes = signal<string[]>([]);
  isSavingSports = signal<boolean>(false);
  sportsModalError = signal<string | null>(null);

  // Opciones de Posiciones (dinámicas según deporte activo)
  private readonly defaultFootballPositions = [
    { value: '', label: 'Todas las posiciones' },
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

  get scoutInterestedSports(): SportDto[] {
    const all = this.availableSports();
    if (this.isAdmin()) {
      return all;
    }
    const userCodes = this.authService.currentUser()?.interestedSportCodes;
    if (!userCodes || userCodes.length === 0) {
      return all.filter((s) => s.code === 'FOOTBALL');
    }
    return all.filter((s) => userCodes.includes(s.code));
  }

  get showSportFilter(): boolean {
    return this.isAdmin() || this.scoutInterestedSports.length >= 2;
  }

  get activeSportForCatalog(): string | null {
    if (this.selectedSport()) {
      return this.selectedSport();
    }
    if (!this.isAdmin() && this.scoutInterestedSports.length === 1) {
      return this.scoutInterestedSports[0].code;
    }
    return null;
  }

  get positionOptions(): { value: string; label: string }[] {
    const activeCode = this.activeSportForCatalog;
    if (activeCode) {
      const positions = this.sportCatalogService.getPositionsForSport(activeCode);
      if (positions.length > 0) {
        return [
          { value: '', label: 'Todas las posiciones' },
          ...positions.map((p) => ({ value: p.name, label: p.name }))
        ];
      }
    }
    const scopedSports = this.scoutInterestedSports;
    if (scopedSports.length > 0) {
      const seen = new Set<string>();
      const opts: { value: string; label: string }[] = [{ value: '', label: 'Todas las posiciones' }];
      for (const sport of scopedSports) {
        for (const p of sport.positions || []) {
          if (!seen.has(p.name)) {
            seen.add(p.name);
            opts.push({ value: p.name, label: p.name });
          }
        }
      }
      if (opts.length > 1) {
        return opts;
      }
    }
    return this.defaultFootballPositions;
  }

  get lateralityFilterLabel(): string {
    const activeCode = this.activeSportForCatalog;
    return activeCode ? this.sportCatalogService.getLateralityLabel(activeCode) : 'Perfil / Pierna hábil';
  }

  get isTennisFilterActive(): boolean {
    return isTennisSport(this.activeSportForCatalog);
  }

  readonly tennisBackhandOptions = TENNIS_BACKHAND_OPTIONS;
  readonly tennisSurfaceOptions = TENNIS_SURFACE_OPTIONS;

  // Opciones de Pierna Hábil
  readonly footOptions = [
    { value: '', label: 'Cualquier perfil' },
    { value: 'DIESTRO', label: 'Diestro' },
    { value: 'ZURDO', label: 'Zurdo' },
    { value: 'AMBIDIESTRO', label: 'Ambidiestro' }
  ];

  // Opciones de País de Residencia Autorizado
  readonly countryOptions: string[] = [
    'Venezuela',
    'Colombia',
    'Chile',
    'Perú',
    'Ecuador',
    'Bolivia'
  ];

  ngOnInit(): void {
    this.sportCatalogService.loadSports().subscribe();
    this.setupDebouncedFilters();
    this.fetchAthletes();
  }

  onSportChange(sportCode: string): void {
    this.selectedSport.set(sportCode || '');
    this.selectedPosition.set('');
    if (!isTennisSport(sportCode)) {
      this.selectedBackhandType.set('');
      this.selectedPreferredSurface.set('');
    }
    this.fetchAthletes(0);
  }

  openSportsModal(): void {
    const currentCodes = this.authService.currentUser()?.interestedSportCodes;
    this.editingSportCodes.set(currentCodes && currentCodes.length > 0 ? [...currentCodes] : ['FOOTBALL']);
    this.sportsModalError.set(null);
    this.isSportsModalOpen.set(true);
  }

  closeSportsModal(): void {
    if (!this.isSavingSports()) {
      this.isSportsModalOpen.set(false);
    }
  }

  toggleEditSport(code: string): void {
    this.editingSportCodes.update((current) => {
      if (current.includes(code)) {
        return current.filter((c) => c !== code);
      }
      const order = this.availableSports().map((s) => s.code);
      const next = [...current, code];
      return order.length > 0 ? order.filter((c) => next.includes(c)) : next;
    });
    if (this.editingSportCodes().length > 0) {
      this.sportsModalError.set(null);
    }
  }

  saveScoutSports(): void {
    const codes = this.editingSportCodes();
    if (codes.length === 0) {
      this.sportsModalError.set('Debes mantener al menos una disciplina deportiva seleccionada.');
      return;
    }
    this.isSavingSports.set(true);
    this.sportsModalError.set(null);
    this.scoutNetworkService.updateMyInterestedSports(codes).subscribe({
      next: (updated) => {
        const updatedCodes = updated.interestedSportCodes || codes;
        const currentUser = this.authService.currentUser();
        if (currentUser) {
          this.authService.currentUser.set({
            ...currentUser,
            interestedSportCodes: updatedCodes,
            interestedSportNames: updated.interestedSportNames || []
          });
        }
        if (this.selectedSport() && !updatedCodes.includes(this.selectedSport())) {
          this.selectedSport.set('');
          this.selectedPosition.set('');
        }
        this.isSavingSports.set(false);
        this.isSportsModalOpen.set(false);
        this.fetchAthletes(0);
      },
      error: (err) => {
        this.isSavingSports.set(false);
        this.sportsModalError.set(err.error?.message || 'No se pudieron actualizar tus disciplinas.');
      }
    });
  }

  private setupDebouncedFilters(): void {
    merge(
      this.searchInput$.pipe(debounceTime(350)),
      this.searchImmediate$
    )
      .pipe(
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => {
        this.fetchAthletes(0);
      });

    this.numericFilter$
      .pipe(
        debounceTime(350),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => {
        this.fetchAthletes(0);
      });
  }

  fetchAthletes(page = 0): void {
    this.isLoading.set(true);
    this.hasError.set(false);

    const trimmedQuery = this.searchQuery().trim();
    const filters: ScoutDirectoryFilters = {
      page,
      size: this.pageSize(),
      query: trimmedQuery ? trimmedQuery : null,
      sportCode: this.selectedSport() ? this.selectedSport() : null,
      birthYear: this.selectedBirthYear(),
      birthYearFrom: this.selectedBirthYearFrom(),
      birthYearTo: this.selectedBirthYearTo(),
      primaryPosition: !this.isTennisFilterActive && this.selectedPosition() ? this.selectedPosition() : null,
      preferredFoot: this.selectedFoot() ? this.selectedFoot() : null,
      backhandType: this.isTennisFilterActive && this.selectedBackhandType() ? this.selectedBackhandType() : null,
      preferredSurface: this.isTennisFilterActive && this.selectedPreferredSurface() ? this.selectedPreferredSurface() : null,
      residenceCountry: this.selectedResidenceCountry() ? this.selectedResidenceCountry() : null,
      minHeightCm: this.minHeightCm(),
      maxHeightCm: this.maxHeightCm(),
      minWeightKg: this.minWeightKg(),
      maxWeightKg: this.maxWeightKg(),
      hasVideo: this.filterOnlyWithVideo() ? true : null,
      hasEuropeanPassport: this.filterOnlyEuropeanPassport() ? true : null,
      hasActiveSubscription: this.isAdmin()
        ? (this.selectedPaymentStatus() === 'PAID' ? true : (this.selectedPaymentStatus() === 'UNPAID' ? false : null))
        : null
    };

    this.directoryService.getDirectory(filters).subscribe({
      next: (response: PageResponse<ScoutDirectoryAthleteItem>) => {
        this.athletes.set(response.content || []);
        this.totalElements.set(response.totalElements || 0);
        this.totalPages.set(response.totalPages || 0);
        this.currentPage.set(response.number || 0);
        this.isLoading.set(false);
      },
      error: () => {
        this.hasError.set(true);
        this.isLoading.set(false);
      }
    });
  }

  onSearchQueryChange(value: string): void {
    this.searchQuery.set(value);
    this.searchInput$.next(value.trim());
  }

  onSearchEnter(): void {
    this.searchImmediate$.next(this.searchQuery().trim());
  }

  clearSearch(): void {
    this.searchQuery.set('');
    this.searchImmediate$.next('');
  }

  onYearFromInputChange(value: string | number | null): void {
    const raw = value === null || value === undefined ? '' : String(value).trim();
    this.birthYearFromInput.set(raw);
    this.selectedBirthYear.set(null);

    if (!raw) {
      if (this.selectedBirthYearFrom() !== null) {
        this.selectedBirthYearFrom.set(null);
        this.numericFilter$.next();
      }
      return;
    }

    if (/^\d{4}$/.test(raw)) {
      const parsed = Number(raw);
      if (parsed >= 1900 && parsed <= 2100) {
        this.selectedBirthYearFrom.set(parsed);
        this.numericFilter$.next();
      }
    }
  }

  onYearToInputChange(value: string | number | null): void {
    const raw = value === null || value === undefined ? '' : String(value).trim();
    this.birthYearToInput.set(raw);
    this.selectedBirthYear.set(null);

    if (!raw) {
      if (this.selectedBirthYearTo() !== null) {
        this.selectedBirthYearTo.set(null);
        this.numericFilter$.next();
      }
      return;
    }

    if (/^\d{4}$/.test(raw)) {
      const parsed = Number(raw);
      if (parsed >= 1900 && parsed <= 2100) {
        this.selectedBirthYearTo.set(parsed);
        this.numericFilter$.next();
      }
    }
  }

  onBiometricRangeChange(
    field: 'minHeightCm' | 'maxHeightCm' | 'minWeightKg' | 'maxWeightKg',
    value: number | string | null
  ): void {
    const parsed = this.parsePositiveDecimal(value);
    this[field].set(parsed);
    this.numericFilter$.next();
  }

  private parsePositiveDecimal(value: number | string | null): number | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }
    const num = typeof value === 'number' ? value : Number(String(value).trim());
    if (Number.isNaN(num) || num <= 0) {
      return null;
    }
    return num;
  }

  onFilterChange(): void {
    this.fetchAthletes(0);
  }

  toggleVideoFilter(): void {
    this.filterOnlyWithVideo.update((prev) => !prev);
    this.fetchAthletes(0);
  }

  togglePassportFilter(): void {
    this.filterOnlyEuropeanPassport.update((prev) => !prev);
    this.fetchAthletes(0);
  }

  toggleAdvancedFilters(): void {
    this.showAdvancedFilters.update((prev) => !prev);
  }

  hasActiveFilters(): boolean {
    return (
      this.searchQuery().trim().length > 0 ||
      !!this.selectedSport() ||
      this.selectedBirthYear() !== null ||
      this.selectedBirthYearFrom() !== null ||
      this.selectedBirthYearTo() !== null ||
      this.birthYearFromInput().length > 0 ||
      this.birthYearToInput().length > 0 ||
      !!this.selectedPosition() ||
      !!this.selectedFoot() ||
      !!this.selectedBackhandType() ||
      !!this.selectedPreferredSurface() ||
      !!this.selectedResidenceCountry() ||
      this.minHeightCm() !== null ||
      this.maxHeightCm() !== null ||
      this.minWeightKg() !== null ||
      this.maxWeightKg() !== null ||
      this.filterOnlyWithVideo() ||
      this.filterOnlyEuropeanPassport()
    );
  }

  resetFilters(): void {
    this.searchQuery.set('');
    this.selectedSport.set('');
    this.selectedBirthYear.set(null);
    this.selectedBirthYearFrom.set(null);
    this.selectedBirthYearTo.set(null);
    this.birthYearFromInput.set('');
    this.birthYearToInput.set('');
    this.selectedPosition.set('');
    this.selectedFoot.set('');
    this.selectedBackhandType.set('');
    this.selectedPreferredSurface.set('');
    this.selectedResidenceCountry.set('');
    this.minHeightCm.set(null);
    this.maxHeightCm.set(null);
    this.minWeightKg.set(null);
    this.maxWeightKg.set(null);
    this.filterOnlyWithVideo.set(false);
    this.filterOnlyEuropeanPassport.set(false);
    this.fetchAthletes(0);
  }

  goToPage(page: number): void {
    if (page >= 0 && page < this.totalPages()) {
      this.fetchAthletes(page);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }

  isTennisAthlete(athlete: ScoutDirectoryAthleteItem): boolean {
    return isTennisSport(athlete.sportCode);
  }

  getTennisTopBadgeLabel(athlete: ScoutDirectoryAthleteItem): string {
    const attrs = athlete.sportAttributes;
    if (attrs?.utrRanking !== undefined && attrs?.utrRanking !== null) {
      return `UTR ${attrs.utrRanking}`;
    }
    if (attrs?.federationRanking) {
      return attrs.federationRanking;
    }
    if (attrs?.playModality) {
      return formatTennisModalityLabel(attrs.playModality);
    }
    return 'Tenis';
  }

  getTennisCardTags(athlete: ScoutDirectoryAthleteItem): string[] {
    const attrs = athlete.sportAttributes;
    if (!attrs) {
      return [];
    }
    const tags: string[] = [];
    if (attrs.backhandType) {
      tags.push(`Revés: ${formatTennisBackhandLabel(attrs.backhandType)}`);
    }
    if (attrs.preferredSurface) {
      tags.push(formatTennisSurfaceLabel(attrs.preferredSurface));
    }
    if (attrs.playModality) {
      tags.push(formatTennisModalityLabel(attrs.playModality));
    }
    if (attrs.playStyle) {
      tags.push(formatTennisPlayStyleLabel(attrs.playStyle));
    }
    if (attrs.utrRanking !== undefined && attrs.utrRanking !== null) {
      tags.push(`UTR ${attrs.utrRanking}`);
    }
    if (attrs.federationRanking) {
      tags.push(attrs.federationRanking);
    }
    return tags;
  }

  contactTutor(athlete: ScoutDirectoryAthleteItem, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    if (this.contactingAthleteId()) {
      return;
    }

    this.contactingAthleteId.set(athlete.id);
    this.directoryService.contactAthleteTutor(athlete.id).subscribe({
      next: (response) => {
        this.contactingAthleteId.set(null);
        if (response.whatsappUrl && typeof window !== 'undefined') {
          window.open(response.whatsappUrl, '_blank', 'noopener,noreferrer');
        }
      },
      error: (err) => {
        this.contactingAthleteId.set(null);
        console.error('Error al generar enlace seguro de WhatsApp:', err);
      }
    });
  }

  openVideoModal(athlete: ScoutDirectoryAthleteItem): void {
    if (athlete.hasVideo && athlete.featuredVideoPlaybackUrl) {
      this.modalClubLogoFailed.set(false);
      this.modalDownloadFeedback.set(null);
      this.activeVideoModal.set(athlete);
    }
  }

  closeVideoModal(): void {
    this.activeVideoModal.set(null);
    this.modalClubLogoFailed.set(false);
    this.modalDownloadFeedback.set(null);
  }

  isAdmin(): boolean {
    return this.authService.currentUser()?.role === 'ADMIN';
  }

  openPaymentInviteModal(athlete: ScoutDirectoryAthleteItem, event?: Event): void {
    event?.stopPropagation();
    this.inviteModalAthlete.set(athlete);
  }

  closePaymentInviteModal(): void {
    this.inviteModalAthlete.set(null);
  }

  onPaymentInvitationSent(resp: PaymentInvitationResponse): void {
    this.athletes.update((list) =>
      list.map((item) =>
        item.id === resp.athleteId
          ? {
              ...item,
              lastPaymentInvitationSentAt: resp.sentAt,
              lastPaymentInvitationCode: resp.discountCode || undefined
            }
          : item
      )
    );
  }

  canDownloadVideo(): boolean {
    const user = this.authService.currentUser();
    if (!user) return false;
    if (user.role === 'ADMIN') return true;
    return user.role === 'SCOUT' && user.scoutVerificationStatus === 'APPROVED';
  }

  downloadModalVideo(athlete: ScoutDirectoryAthleteItem): void {
    const videoId = athlete.featuredVideoId;
    if (!videoId || this.downloadingVideoId() === videoId) {
      return;
    }

    const fallbackName = `${athlete.slug || 'atleta'}-${athlete.featuredVideoTitle || 'video'}.mp4`
      .toLowerCase()
      .replace(/[^a-z0-9.-]+/g, '-');

    this.downloadingVideoId.set(videoId);
    this.modalDownloadFeedback.set(null);

    this.videoUploadService.downloadVideo(videoId, fallbackName).subscribe({
      next: (result) => {
        this.downloadingVideoId.set(null);
        if (result.status === 'PROCESSING') {
          this.modalDownloadFeedback.set({
            type: 'info',
            text: result.message || 'El video se está preparando para descarga, intenta de nuevo en unos segundos.'
          });
        }
      },
      error: (err) => {
        this.downloadingVideoId.set(null);
        const msg = err?.status === 403
          ? 'No tienes permisos para descargar este video.'
          : 'No se pudo descargar el video en este momento. Intenta nuevamente.';
        this.modalDownloadFeedback.set({ type: 'error', text: msg });
      }
    });
  }

  onClubLogoError(athleteId: string): void {
    this.failedClubLogos.update((prev) => {
      const updated = new Set(prev);
      updated.add(athleteId);
      return updated;
    });
  }

  isClubLogoLoaded(athlete: ScoutDirectoryAthleteItem): boolean {
    return !!athlete.clubLogoUrl && !this.failedClubLogos().has(athlete.id);
  }

  onModalClubLogoError(): void {
    this.modalClubLogoFailed.set(true);
  }

  @HostListener('window:keydown.escape')
  onEscapePress(): void {
    if (this.activeVideoModal()) {
      this.closeVideoModal();
    }
  }

  getPositionBadgeClass(position: string): string {
    const pos = (position || '').toUpperCase();
    if (pos.includes('DELANTERO') || pos.includes('EXTREMO')) {
      return 'badge-attack';
    }
    if (pos.includes('MEDIOCAMPISTA') || pos.includes('PIVOTE') || pos.includes('VOLANTE')) {
      return 'badge-midfield';
    }
    if (pos.includes('DEFENSA') || pos.includes('LATERAL') || pos.includes('CENTRAL')) {
      return 'badge-defense';
    }
    if (pos.includes('PORTERO') || pos.includes('ARQUERO')) {
      return 'badge-gk';
    }
    return 'badge-neutral';
  }
}
