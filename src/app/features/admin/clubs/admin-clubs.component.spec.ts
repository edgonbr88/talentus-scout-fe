import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { provideRouter } from '@angular/router';
import { AdminClubsComponent } from './admin-clubs.component';
import { AdminClubService } from '../../../core/services/admin-club.service';
import { SportCatalogService } from '../../../core/services/sport-catalog.service';
import { AdminClub, AdminClubPage, ClubStats } from '../../../core/models/admin-club.model';
import { SportDto } from '../../../core/models/sport.model';

describe('AdminClubsComponent (TS-60 / TS-94) - Mantenedor de Clubes Polideportivos', () => {
  let component: AdminClubsComponent;
  let fixture: ComponentFixture<AdminClubsComponent>;
  let adminClubServiceSpy: jasmine.SpyObj<AdminClubService>;

  const mockSports: SportDto[] = [
    { code: 'FOOTBALL', name: 'Fútbol', lateralityLabel: 'Pierna hábil', displayOrder: 1, positions: [] },
    { code: 'FUTSAL', name: 'Futsal', lateralityLabel: 'Pierna hábil', displayOrder: 2, positions: [] },
    { code: 'VOLLEYBALL', name: 'Voleibol', lateralityLabel: 'Perfil hábil', displayOrder: 3, positions: [] },
    { code: 'BASKETBALL', name: 'Básquetbol', lateralityLabel: 'Perfil hábil', displayOrder: 4, positions: [] },
    { code: 'BASEBALL', name: 'Béisbol', lateralityLabel: 'Perfil hábil', displayOrder: 5, positions: [] },
    { code: 'WATER_POLO', name: 'Waterpolo', lateralityLabel: 'Perfil hábil', displayOrder: 6, positions: [] }
  ];

  const mockClub1: AdminClub = {
    id: 'club-uuid-1',
    name: 'Caracas Fútbol Club',
    federationCode: 'FVF-001',
    city: 'Caracas',
    state: 'Distrito Capital',
    country: 'Venezuela',
    logoUrl: '/uploads/clubs/caracas.png',
    verifiedOfficial: true,
    createdAt: new Date().toISOString(),
    athletesCount: 12,
    scoutsCount: 3,
    sportCodes: ['FOOTBALL', 'FUTSAL'],
    sportNames: ['Fútbol', 'Futsal']
  };

  const mockClub2: AdminClub = {
    id: 'club-uuid-2',
    name: 'Academia Los Samanes',
    federationCode: null,
    city: 'Maracay',
    state: 'Aragua',
    country: 'Venezuela',
    logoUrl: null,
    verifiedOfficial: false,
    createdAt: new Date().toISOString(),
    athletesCount: 4,
    scoutsCount: 1,
    sportCodes: ['BASKETBALL'],
    sportNames: ['Básquetbol']
  };

  const mockPage: AdminClubPage = {
    content: [mockClub1, mockClub2],
    totalElements: 2,
    totalPages: 1,
    size: 20,
    number: 0
  };

  const mockStats: ClubStats = {
    totalClubs: 2,
    verifiedClubs: 1,
    pendingClubs: 1,
    totalAffiliatedAthletes: 16
  };

  const sportCatalogMock = {
    sports: signal<SportDto[]>(mockSports),
    isLoading: signal<boolean>(false),
    isLoaded: signal<boolean>(true),
    loadSports: jasmine.createSpy('loadSports').and.returnValue(of(mockSports)),
    getSportName: (code?: string | null) =>
      mockSports.find((s) => s.code === code)?.name || code || 'Fútbol'
  };

  beforeEach(async () => {
    sportCatalogMock.loadSports.calls.reset();

    adminClubServiceSpy = jasmine.createSpyObj('AdminClubService', [
      'getClubs',
      'getStats',
      'getClub',
      'createClub',
      'updateClub',
      'toggleVerification',
      'uploadLogo',
      'deleteClub'
    ]);

    adminClubServiceSpy.getStats.and.returnValue(of(mockStats));
    adminClubServiceSpy.getClubs.and.returnValue(of(mockPage));

    await TestBed.configureTestingModule({
      imports: [AdminClubsComponent],
      providers: [
        { provide: AdminClubService, useValue: adminClubServiceSpy },
        { provide: SportCatalogService, useValue: sportCatalogMock },
        provideRouter([])
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminClubsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('debe instanciarse correctamente, cargar catálogo de deportes, estadísticas y clubes', () => {
    expect(component).toBeTruthy();
    expect(sportCatalogMock.loadSports).toHaveBeenCalled();
    expect(adminClubServiceSpy.getStats).toHaveBeenCalled();
    expect(adminClubServiceSpy.getClubs).toHaveBeenCalledWith('', 'ALL', 0, 20, undefined);
    expect(component.clubs().length).toBe(2);
    expect(component.availableSports().length).toBe(6);
  });

  it('debe alternar la verificación oficial en un clic', () => {
    const updatedClub: AdminClub = { ...mockClub2, verifiedOfficial: true };
    adminClubServiceSpy.toggleVerification.and.returnValue(of(updatedClub));

    component.toggleVerification(mockClub2);

    expect(adminClubServiceSpy.toggleVerification).toHaveBeenCalledWith(mockClub2.id, true);
    expect(component.feedback()?.type).toBe('success');
    expect(component.feedback()?.text).toContain('verificado como oficial');
  });

  it('debe filtrar por estado y por disciplina deportiva', () => {
    component.setFilter('VERIFIED');
    expect(component.currentFilter()).toBe('VERIFIED');
    expect(adminClubServiceSpy.getClubs).toHaveBeenCalledWith('', 'VERIFIED', 0, 20, undefined);

    component.onSportFilterChange('BASKETBALL');
    expect(component.selectedSportFilter()).toBe('BASKETBALL');
    expect(adminClubServiceSpy.getClubs).toHaveBeenCalledWith('', 'VERIFIED', 0, 20, 'BASKETBALL');
  });

  it('debe buscar clubes en tiempo real al escribir en el buscador', () => {
    component.searchQuery = 'Caracas';
    component.onSearchChange();

    expect(adminClubServiceSpy.getClubs).toHaveBeenCalledWith('Caracas', 'ALL', 0, 20, undefined);
  });

  it('debe inicializar disciplinas en modal de creación/edición y validar al menos una disciplina', () => {
    component.openCreateModal();
    expect(component.isEditModalOpen()).toBeTrue();
    expect(component.formSportCodes()).toEqual(['FOOTBALL']);

    // Deseleccionar el único deporte debe bloquear el guardado
    component.formName = 'Club Sin Deporte';
    component.formCity = 'Caracas';
    component.formState = 'Miranda';
    component.toggleFormSport('FOOTBALL');
    expect(component.formSportCodes()).toEqual([]);

    component.saveClub();
    expect(component.formError()).toContain('al menos una disciplina deportiva');
    expect(adminClubServiceSpy.createClub).not.toHaveBeenCalled();

    // Seleccionar múltiples disciplinas y guardar
    adminClubServiceSpy.createClub.and.returnValue(of(mockClub1));
    component.toggleFormSport('BASKETBALL');
    component.toggleFormSport('VOLLEYBALL');
    component.saveClub();

    expect(adminClubServiceSpy.createClub).toHaveBeenCalledWith(
      jasmine.objectContaining({
        name: 'Club Sin Deporte',
        sportCodes: ['VOLLEYBALL', 'BASKETBALL']
      })
    );
  });

  it('debe precargar las disciplinas existentes al editar un club polideportivo', () => {
    component.openEditModal(mockClub1);
    expect(component.isEditModalOpen()).toBeTrue();
    expect(component.editingClub()?.name).toBe('Caracas Fútbol Club');
    expect(component.formSportCodes()).toEqual(['FOOTBALL', 'FUTSAL']);

    component.closeEditModal();
    expect(component.isEditModalOpen()).toBeFalse();
  });

  it('debe abrir modal de confirmación de eliminación y ejecutar baja segura con política de integridad', () => {
    adminClubServiceSpy.deleteClub.and.returnValue(of(undefined));

    component.openDeleteModal(mockClub1);
    expect(component.isDeleteModalOpen()).toBeTrue();
    expect(component.clubToDelete()?.id).toBe(mockClub1.id);

    component.confirmDelete();

    expect(adminClubServiceSpy.deleteClub).toHaveBeenCalledWith(mockClub1.id);
    expect(component.isDeleteModalOpen()).toBeFalse();
    expect(component.feedback()?.type).toBe('success');
    expect(component.feedback()?.text).toContain('atletas asociados pasaron a independientes');
  });
});
