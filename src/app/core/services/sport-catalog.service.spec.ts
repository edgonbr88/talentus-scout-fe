import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SportCatalogService } from './sport-catalog.service';
import { SportDto } from '../models/sport.model';

describe('SportCatalogService (TS-94)', () => {
  let service: SportCatalogService;
  let httpMock: HttpTestingController;

  const mockSports: SportDto[] = [
    {
      code: 'FOOTBALL',
      name: 'Fútbol',
      lateralityLabel: 'Pierna hábil',
      displayOrder: 1,
      positions: [
        { id: 'pos-1', name: 'Portero', displayOrder: 1 },
        { id: 'pos-2', name: 'Delantero Centro', displayOrder: 10 }
      ]
    },
    {
      code: 'BASKETBALL',
      name: 'Básquetbol',
      lateralityLabel: 'Perfil hábil',
      displayOrder: 4,
      positions: [
        { id: 'pos-3', name: 'Base (Armador)', displayOrder: 1 }
      ]
    }
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        SportCatalogService
      ]
    });
    service = TestBed.inject(SportCatalogService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe consultar GET /api/v1/sports una sola vez usando cache shareReplay y poblar signals', () => {
    let firstResult: SportDto[] = [];
    let secondResult: SportDto[] = [];

    service.loadSports().subscribe((data) => (firstResult = data));
    service.loadSports().subscribe((data) => (secondResult = data));

    const req = httpMock.expectOne('/api/v1/sports');
    expect(req.request.method).toBe('GET');
    req.flush(mockSports);

    expect(firstResult.length).toBe(2);
    expect(secondResult.length).toBe(2);
    expect(service.sports().length).toBe(2);
    expect(service.isLoaded()).toBeTrue();
    expect(service.isLoading()).toBeFalse();
  });

  it('debe retornar posiciones, etiqueta de lateralidad y nombre según el deporte', () => {
    service.loadSports().subscribe();
    httpMock.expectOne('/api/v1/sports').flush(mockSports);

    expect(service.getPositionsForSport('FOOTBALL').map((p) => p.name)).toEqual([
      'Portero',
      'Delantero Centro'
    ]);
    expect(service.getPositionsForSport('BASKETBALL').map((p) => p.name)).toEqual([
      'Base (Armador)'
    ]);
    expect(service.getLateralityLabel('FOOTBALL')).toBe('Pierna hábil');
    expect(service.getLateralityLabel('BASKETBALL')).toBe('Perfil hábil');
    expect(service.getSportName('BASKETBALL')).toBe('Básquetbol');
    expect(service.getSportName('WATER_POLO')).toBe('Waterpolo');
    expect(service.getSportName('TENNIS')).toBe('Tenis');
    expect(service.getLateralityLabel('TENNIS')).toBe('Mano hábil');
  });
});
