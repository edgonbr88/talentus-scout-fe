export type SportCode =
  | 'FOOTBALL'
  | 'FUTSAL'
  | 'VOLLEYBALL'
  | 'BASKETBALL'
  | 'BASEBALL'
  | 'WATER_POLO';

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
