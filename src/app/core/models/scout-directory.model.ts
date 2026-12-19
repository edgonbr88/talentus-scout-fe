import { TennisSportAttributes } from './sport.model';

export interface ScoutDirectoryAthleteItem {
  id: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  birthYear: number;
  category: string;
  sportCode?: string;
  sportName?: string;
  lateralityLabel?: string;
  primaryPosition: string;
  secondaryPosition?: string;
  preferredFoot: string;
  sportAttributes?: TennisSportAttributes | null;
  heightCm?: number | null;
  weightKg?: number | null;
  nationality: string;
  secondaryPassports?: string;
  hasEuropeanPassport: boolean;
  clubId?: string;
  clubName?: string;
  clubLogoUrl?: string;
  profilePhotoUrl?: string;
  slug: string;
  verifiedBadgesCount: number;
  hasVideo: boolean;
  featuredVideoId?: string;
  featuredVideoPlaybackUrl?: string;
  featuredVideoThumbnailUrl?: string;
  featuredVideoTitle?: string;
  medicalCertifiedMetrics?: boolean;
  residenceCountry?: string;
  updatedAt: string;
  // Metadatos exclusivos para ADMIN (TS-90)
  hasActiveSubscription?: boolean;
  legalVerificationStatus?: string;
  isPublic?: boolean;
  recipientEmail?: string;
  lastPaymentInvitationSentAt?: string;
  lastPaymentInvitationCode?: string;
}

export interface ScoutDirectoryFilters {
  query?: string | null;
  sportCode?: string | null;
  birthYear?: number | null;
  birthYearFrom?: number | null;
  birthYearTo?: number | null;
  primaryPosition?: string | null;
  preferredFoot?: string | null;
  backhandType?: string | null;
  preferredSurface?: string | null;
  clubId?: string | null;
  hasEuropeanPassport?: boolean | null;
  hasVideo?: boolean | null;
  residenceCountry?: string | null;
  minHeightCm?: number | null;
  maxHeightCm?: number | null;
  minWeightKg?: number | null;
  maxWeightKg?: number | null;
  hasActiveSubscription?: boolean | null;
  page: number;
  size: number;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}
