import { Component, EventEmitter, Output } from '@angular/core';


@Component({
    selector: 'app-athlete-terms-modal',
    imports: [],
    templateUrl: './athlete-terms-modal.component.html',
    styleUrl: './athlete-terms-modal.component.css'
})
export class AthleteTermsModalComponent {
  @Output() close = new EventEmitter<void>();

  onClose(): void {
    this.close.emit();
  }
}
