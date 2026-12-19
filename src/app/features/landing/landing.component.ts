import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

export type LandingSportCode =
  | 'FOOTBALL'
  | 'FUTSAL'
  | 'VOLLEYBALL'
  | 'BASKETBALL'
  | 'BASEBALL'
  | 'WATER_POLO'
  | 'TENNIS';

export interface SportShowcaseItem {
  code: LandingSportCode;
  name: string;
  initials: string;
  athleteName: string;
  category: string;
  club: string;
  position: string;
  lateralityLabel: string;
  lateralityValue: string;
  highlightMetric: string;
  accentClass: string;
}

@Component({
  selector: 'app-landing',
  imports: [RouterLink],
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.css'
})
export class LandingComponent {
  readonly emailCopied = signal<boolean>(false);
  private copyTimeout: ReturnType<typeof setTimeout> | null = null;

  readonly officialEmail = 'contacto@talentusscout.com';
  readonly instagramUrl = 'https://www.instagram.com/talentusscout/';

  readonly sportShowcases: readonly SportShowcaseItem[] = [
    {
      code: 'FOOTBALL',
      name: 'Fútbol',
      initials: 'GP',
      athleteName: 'Gabriel Pérez',
      category: 'Cat. 2010',
      club: 'Deportivo Miranda',
      position: 'Delantero Centro',
      lateralityLabel: 'Pierna hábil',
      lateralityValue: 'Diestro',
      highlightMetric: '175 cm · 66 kg',
      accentClass: 'accent-emerald'
    },
    {
      code: 'FUTSAL',
      name: 'Futsal',
      initials: 'DM',
      athleteName: 'Diego Morales',
      category: 'Cat. 2009',
      club: 'Bucaneros Futsal',
      position: 'Ala Izquierdo',
      lateralityLabel: 'Pierna hábil',
      lateralityValue: 'Zurdo',
      highlightMetric: '171 cm · 63 kg',
      accentClass: 'accent-teal'
    },
    {
      code: 'VOLLEYBALL',
      name: 'Voleibol',
      initials: 'SR',
      athleteName: 'Sofía Rojas',
      category: 'Cat. 2010',
      club: 'Academia Distrito Vóley',
      position: 'Punta / Receptora',
      lateralityLabel: 'Mano hábil',
      lateralityValue: 'Diestra',
      highlightMetric: '179 cm · Alcance 292 cm',
      accentClass: 'accent-sky'
    },
    {
      code: 'BASKETBALL',
      name: 'Básquetbol',
      initials: 'MV',
      athleteName: 'Mateo Valera',
      category: 'Cat. 2008',
      club: 'Club Metropolitano Basket',
      position: 'Base (Armador)',
      lateralityLabel: 'Mano hábil',
      lateralityValue: 'Diestro',
      highlightMetric: '186 cm · Enverg. 192 cm',
      accentClass: 'accent-amber'
    },
    {
      code: 'BASEBALL',
      name: 'Béisbol',
      initials: 'LC',
      athleteName: 'Luis Castillo',
      category: 'Cat. 2009',
      club: 'Academia Leones Juvenil',
      position: 'Campocorto (SS)',
      lateralityLabel: 'Brazo / Bateo',
      lateralityValue: 'Derecho / Ambidiestro',
      highlightMetric: '181 cm · 60 yd 6.7s',
      accentClass: 'accent-emerald'
    },
    {
      code: 'WATER_POLO',
      name: 'Waterpolo',
      initials: 'AC',
      athleteName: 'Andrés Cabrera',
      category: 'Cat. 2009',
      club: 'Club Acuático Miranda',
      position: 'Boya (Centro)',
      lateralityLabel: 'Brazo hábil',
      lateralityValue: 'Diestro',
      highlightMetric: '184 cm · 77 kg',
      accentClass: 'accent-sky'
    },
    {
      code: 'TENNIS',
      name: 'Tenis',
      initials: 'CH',
      athleteName: 'Camila Herrera',
      category: 'Cat. 2009',
      club: 'Academia Caracas Tenis',
      position: 'Singles · Arcilla · Revés 2 manos',
      lateralityLabel: 'Mano hábil',
      lateralityValue: 'Diestra',
      highlightMetric: '172 cm · UTR 8.40 · ITF #412',
      accentClass: 'accent-volt'
    }
  ];

  readonly selectedSportCode = signal<LandingSportCode>('FOOTBALL');

  readonly activeSportShowcase = computed<SportShowcaseItem>(() => {
    const code = this.selectedSportCode();
    return this.sportShowcases.find((item) => item.code === code) ?? this.sportShowcases[0];
  });

  selectSport(code: LandingSportCode): void {
    this.selectedSportCode.set(code);
  }

  copyEmail(): void {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(this.officialEmail).then(() => {
        this.triggerCopiedFeedback();
      }).catch(() => {
        this.fallbackCopyText(this.officialEmail);
      });
    } else {
      this.fallbackCopyText(this.officialEmail);
    }
  }

  private triggerCopiedFeedback(): void {
    this.emailCopied.set(true);
    if (this.copyTimeout) {
      clearTimeout(this.copyTimeout);
    }
    this.copyTimeout = setTimeout(() => {
      this.emailCopied.set(false);
    }, 2500);
  }

  private fallbackCopyText(text: string): void {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-9999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      document.execCommand('copy');
      this.triggerCopiedFeedback();
    } catch (err) {
      console.warn('No se pudo copiar el correo al portapapeles', err);
    }
    document.body.removeChild(textArea);
  }
}
