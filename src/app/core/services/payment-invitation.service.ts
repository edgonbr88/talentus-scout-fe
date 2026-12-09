import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface AvailableDiscountCodeDto {
  id: string;
  code: string;
  description?: string;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: number;
  maxUses?: number | null;
  currentUses: number;
  expiresAt?: string | null;
  isActive: boolean;
}

export interface PaymentInvitationResponse {
  id: string;
  athleteId: string;
  athleteName?: string;
  recipientEmail: string;
  discountCode?: string | null;
  sentAt: string;
  message?: string;
}

@Injectable({
  providedIn: 'root'
})
export class PaymentInvitationService {
  private http = inject(HttpClient);

  getAvailableDiscountCodes(): Observable<AvailableDiscountCodeDto[]> {
    return this.http.get<AvailableDiscountCodeDto[]>('/api/v1/admin/discount-codes/available');
  }

  getLatestInvitation(athleteId: string): Observable<PaymentInvitationResponse | null> {
    return this.http.get<PaymentInvitationResponse | null>(
      `/api/v1/admin/athletes/${athleteId}/payment-invitations/latest`
    );
  }

  sendPaymentInvitation(athleteId: string, discountCodeId: string | null): Observable<PaymentInvitationResponse> {
    return this.http.post<PaymentInvitationResponse>(
      `/api/v1/admin/athletes/${athleteId}/payment-invitation`,
      { discountCodeId }
    );
  }
}
