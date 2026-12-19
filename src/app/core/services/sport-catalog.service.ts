import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, shareReplay, tap } from 'rxjs/operators';
import { SportDto, SportPositionDto } from '../models/sport.model';

const FALLBACK_SPORT_NAMES: Record<string, string> = {
  FOOTBALL: 'Fútbol',
  FUTSAL: 'Futsal',
  VOLLEYBALL: 'Voleibol',
  BASKETBALL: 'Básquetbol',
  BASEBALL: 'Béisbol',
  WATER_POLO: 'Waterpolo',
  TENNIS: 'Tenis'
};

@Injectable({
  providedIn: 'root'
})
export class SportCatalogService {
  private http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/sports';

  private sportsRequest$: Observable<SportDto[]> | null = null;

  readonly sports = signal<SportDto[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly isLoaded = signal<boolean>(false);

  loadSports(forceRefresh = false): Observable<SportDto[]> {
    if (!forceRefresh && this.sportsRequest$) {
      return this.sportsRequest$;
    }

    this.isLoading.set(true);
    this.sportsRequest$ = this.http.get<SportDto[]>(this.baseUrl).pipe(
      tap((items) => {
        this.sports.set(items ?? []);
        this.isLoaded.set(true);
        this.isLoading.set(false);
      }),
      catchError((err) => {
        console.error('Error al cargar el catálogo de deportes:', err);
        this.isLoading.set(false);
        this.sportsRequest$ = null;
        return of(this.sports());
      }),
      shareReplay(1)
    );

    return this.sportsRequest$;
  }

  getPositionsForSport(sportCode?: string | null): SportPositionDto[] {
    const resolvedCode = (sportCode || 'FOOTBALL').trim().toUpperCase();
    const sport = this.sports().find((s) => s.code === resolvedCode);
    return sport?.positions ?? [];
  }

  getLateralityLabel(sportCode?: string | null): string {
    const resolvedCode = (sportCode || 'FOOTBALL').trim().toUpperCase();
    const sport = this.sports().find((s) => s.code === resolvedCode);
    if (sport?.lateralityLabel) {
      return sport.lateralityLabel;
    }
    if (resolvedCode === 'TENNIS') {
      return 'Mano hábil';
    }
    return resolvedCode === 'FOOTBALL' || resolvedCode === 'FUTSAL'
      ? 'Pierna hábil'
      : 'Perfil hábil';
  }

  getSportName(sportCode?: string | null): string {
    const resolvedCode = (sportCode || 'FOOTBALL').trim().toUpperCase();
    const sport = this.sports().find((s) => s.code === resolvedCode);
    return sport?.name || FALLBACK_SPORT_NAMES[resolvedCode] || resolvedCode;
  }
}
