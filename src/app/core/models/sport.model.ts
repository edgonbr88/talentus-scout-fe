export type SportCode =
  | 'FOOTBALL'
  | 'FUTSAL'
  | 'VOLLEYBALL'
  | 'BASKETBALL'
  | 'BASEBALL'
  | 'WATER_POLO'
  | 'TENNIS';

export type TennisBackhandType = 'UNA_MANO' | 'DOS_MANOS';
export type TennisPreferredSurface = 'ARCILLA' | 'CANCHA_DURA' | 'CESPED' | 'INDISTINTA';
export type TennisPlayModality = 'SINGLES' | 'DOBLES' | 'AMBAS';
export type TennisPlayStyle = 'FONDO' | 'ALL_COURT' | 'SAQUE_Y_VOLEA';

export interface TennisSportAttributes {
  backhandType?: TennisBackhandType | string | null;
  preferredSurface?: TennisPreferredSurface | string | null;
  utrRanking?: number | string | null;
  federationRanking?: string | null;
  playModality?: TennisPlayModality | string | null;
  playStyle?: TennisPlayStyle | string | null;
}

export interface SelectOptionItem<T extends string = string> {
  value: T;
  label: string;
}

export const TENNIS_BACKHAND_OPTIONS: readonly SelectOptionItem<TennisBackhandType>[] = [
  { value: 'UNA_MANO', label: 'Una mano' },
  { value: 'DOS_MANOS', label: 'Dos manos' }
];

export const TENNIS_SURFACE_OPTIONS: readonly SelectOptionItem<TennisPreferredSurface>[] = [
  { value: 'ARCILLA', label: 'Arcilla' },
  { value: 'CANCHA_DURA', label: 'Cancha dura' },
  { value: 'CESPED', label: 'Césped' },
  { value: 'INDISTINTA', label: 'Indistinta' }
];

export const TENNIS_MODALITY_OPTIONS: readonly SelectOptionItem<TennisPlayModality>[] = [
  { value: 'SINGLES', label: 'Singles' },
  { value: 'DOBLES', label: 'Dobles' },
  { value: 'AMBAS', label: 'Singles y Dobles' }
];

export const TENNIS_PLAY_STYLE_OPTIONS: readonly SelectOptionItem<TennisPlayStyle>[] = [
  { value: 'FONDO', label: 'Jugador de fondo' },
  { value: 'ALL_COURT', label: 'All-Court' },
  { value: 'SAQUE_Y_VOLEA', label: 'Saque y Volea' }
];

export function isTennisSport(sportCode?: string | null): boolean {
  return (sportCode || '').trim().toUpperCase() === 'TENNIS';
}

export function formatTennisBackhandLabel(value?: string | null): string {
  if (!value) return '';
  return TENNIS_BACKHAND_OPTIONS.find((o) => o.value === value)?.label || value;
}

export function formatTennisSurfaceLabel(value?: string | null): string {
  if (!value) return '';
  return TENNIS_SURFACE_OPTIONS.find((o) => o.value === value)?.label || value;
}

export function formatTennisModalityLabel(value?: string | null): string {
  if (!value) return '';
  return TENNIS_MODALITY_OPTIONS.find((o) => o.value === value)?.label || value;
}

export function formatTennisPlayStyleLabel(value?: string | null): string {
  if (!value) return '';
  return TENNIS_PLAY_STYLE_OPTIONS.find((o) => o.value === value)?.label || value;
}

export function sanitizeTennisAttributes(attrs?: TennisSportAttributes | null): TennisSportAttributes | undefined {
  if (!attrs) return undefined;
  const cleaned: TennisSportAttributes = {};
  if (attrs.backhandType) cleaned.backhandType = attrs.backhandType;
  if (attrs.preferredSurface) cleaned.preferredSurface = attrs.preferredSurface;
  if (attrs.utrRanking !== undefined && attrs.utrRanking !== null && String(attrs.utrRanking).trim() !== '') {
    cleaned.utrRanking = Number(attrs.utrRanking);
  }
  if (attrs.federationRanking && attrs.federationRanking.trim()) {
    cleaned.federationRanking = attrs.federationRanking.trim();
  }
  if (attrs.playModality) cleaned.playModality = attrs.playModality;
  if (attrs.playStyle) cleaned.playStyle = attrs.playStyle;
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

export interface SportPositionDto {
  id: string;
  name: string;
  displayOrder: number;
}

export interface SportDto {
  code: SportCode | string;
  name: string;
  lateralityLabel: string;
  displayOrder: number;
  positions: SportPositionDto[];
}
