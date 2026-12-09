import { Component, EventEmitter, HostListener, Input, OnChanges, OnDestroy, Output, PLATFORM_ID, SimpleChanges, inject, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  AvailableDiscountCodeDto,
  PaymentInvitationResponse,
  PaymentInvitationService
} from '../../../core/services/payment-invitation.service';

@Component({
  selector: 'app-payment-invitation-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './payment-invitation-modal.component.html',
  styleUrls: ['./payment-invitation-modal.component.css']
})
export class PaymentInvitationModalComponent implements OnChanges, OnDestroy {
  private invitationService = inject(PaymentInvitationService);
  private platformId = inject(PLATFORM_ID);
  private previousBodyOverflow: string | null = null;

  @Input() open = false;
  @Input() athleteId: string | null = null;
  @Input() athleteName = '';
  @Input() recipientEmail: string | null = null;
  @Input() lastSentAt: string | null = null;
  @Input() lastSentCode: string | null = null;

  @Output() closed = new EventEmitter<void>();
  @Output() invitationSent = new EventEmitter<PaymentInvitationResponse>();

  availableCodes = signal<AvailableDiscountCodeDto[]>([]);
  loadingCodes = signal<boolean>(false);
  includeCoupon = signal<boolean>(false);
  selectedDiscountCodeId = signal<string>('');
  isSending = signal<boolean>(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  latestSentAt = signal<string | null>(null);
  latestSentCode = signal<string | null>(null);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['open']) {
      if (this.open) {
        this.lockBodyScroll();
        if (this.athleteId) {
          this.resetState();
          this.latestSentAt.set(this.lastSentAt);
          this.latestSentCode.set(this.lastSentCode);
          this.loadAvailableCodes();
          this.loadLatestInvitation(this.athleteId);
        }
      } else {
        this.unlockBodyScroll();
      }
    }
  }

  ngOnDestroy(): void {
    this.unlockBodyScroll();
  }

  @HostListener('window:keydown.escape')
  onEscapeKey(): void {
    if (this.open) {
      this.close();
    }
  }

  private lockBodyScroll(): void {
    if (!isPlatformBrowser(this.platformId) || typeof document === 'undefined') return;
    if (this.previousBodyOverflow === null) {
      this.previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
  }

  private unlockBodyScroll(): void {
    if (!isPlatformBrowser(this.platformId) || typeof document === 'undefined') return;
    if (this.previousBodyOverflow !== null) {
      document.body.style.overflow = this.previousBodyOverflow;
      this.previousBodyOverflow = null;
    }
  }

  private resetState(): void {
    this.includeCoupon.set(false);
    this.selectedDiscountCodeId.set('');
    this.isSending.set(false);
    this.errorMessage.set(null);
    this.successMessage.set(null);
  }

  private loadAvailableCodes(): void {
    this.loadingCodes.set(true);
    this.invitationService.getAvailableDiscountCodes().subscribe({
      next: (codes) => {
        this.availableCodes.set(codes || []);
        this.loadingCodes.set(false);
      },
      error: () => {
        this.availableCodes.set([]);
        this.loadingCodes.set(false);
      }
    });
  }

  private loadLatestInvitation(athleteId: string): void {
    this.invitationService.getLatestInvitation(athleteId).subscribe({
      next: (latest) => {
        if (latest?.sentAt) {
          this.latestSentAt.set(latest.sentAt);
          this.latestSentCode.set(latest.discountCode || null);
        }
      },
      error: () => {
        // Ignorar si no hay envíos previos
      }
    });
  }

  selectedCodeObject(): AvailableDiscountCodeDto | undefined {
    const id = this.selectedDiscountCodeId();
    return this.availableCodes().find((c) => c.id === id);
  }

  formatCodeOption(code: AvailableDiscountCodeDto): string {
    const benefit = code.discountType === 'PERCENTAGE'
      ? `${code.discountValue}% OFF`
      : `$${code.discountValue} USD OFF`;
    const remaining = code.maxUses != null
      ? ` · ${Math.max(0, code.maxUses - (code.currentUses || 0))} usos disp.`
      : ' · Ilimitado';
    return `${code.code} (${benefit}${remaining})`;
  }

  submit(): void {
    if (!this.athleteId || this.isSending()) return;
    if (this.includeCoupon() && !this.selectedDiscountCodeId()) {
      this.errorMessage.set('Selecciona un código de descuento activo o elige enviar sin código.');
      return;
    }

    this.isSending.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const discountId = this.includeCoupon() ? this.selectedDiscountCodeId() : null;
    this.invitationService.sendPaymentInvitation(this.athleteId, discountId).subscribe({
      next: (resp) => {
        this.isSending.set(false);
        this.latestSentAt.set(resp.sentAt);
        this.latestSentCode.set(resp.discountCode || null);
        this.successMessage.set(`Invitación enviada correctamente a ${resp.recipientEmail}.`);
        this.invitationSent.emit(resp);
      },
      error: (err) => {
        this.isSending.set(false);
        this.errorMessage.set(
          err?.error?.message || 'No se pudo enviar la invitación en este momento. Intenta nuevamente.'
        );
      }
    });
  }

  close(): void {
    this.closed.emit();
  }
}
