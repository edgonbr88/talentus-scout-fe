import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SimpleChange } from '@angular/core';
import { of, throwError } from 'rxjs';
import { YouTubeViewerModalComponent } from './youtube-viewer-modal.component';
import { AthleteService } from '../../../core/services/athlete.service';

describe('YouTubeViewerModalComponent', () => {
  let component: YouTubeViewerModalComponent;
  let fixture: ComponentFixture<YouTubeViewerModalComponent>;
  let athleteServiceSpy: jasmine.SpyObj<AthleteService>;

  beforeEach(async () => {
    athleteServiceSpy = jasmine.createSpyObj('AthleteService', ['getAthleteYouTubeMedia']);

    await TestBed.configureTestingModule({
      imports: [YouTubeViewerModalComponent],
      providers: [{ provide: AthleteService, useValue: athleteServiceSpy }]
    }).compileComponents();

    fixture = TestBed.createComponent(YouTubeViewerModalComponent);
    component = fixture.componentInstance;
    component.athleteId = 'athlete-uuid-1';
    component.athleteName = 'Gabriel Pérez';
  });

  function openModal(): void {
    component.open = true;
    component.ngOnChanges({
      open: new SimpleChange(false, true, true)
    });
    fixture.detectChanges();
  }

  it('should render single video mode via youtube-nocookie.com and emit videoPlayed', () => {
    athleteServiceSpy.getAthleteYouTubeMedia.and.returnValue(of({
      mode: 'SINGLE_VIDEO',
      sourceTitle: 'Gabriel Pérez 10',
      videos: [
        {
          videoId: 'dQw4w9WgXcQ',
          title: 'Highlights Clausura Sub-17',
          thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
          publishedAt: '2026-11-10T18:30:00Z',
          durationSeconds: 255,
          embeddable: true
        }
      ],
      nextPageToken: null,
      hasMore: false
    }));

    const playedSpy = spyOn(component.videoPlayed, 'emit');
    openModal();

    const compiled = fixture.nativeElement as HTMLElement;
    const iframe = compiled.querySelector('iframe.yt-embed-iframe') as HTMLIFrameElement;
    expect(iframe).toBeTruthy();
    expect(iframe.getAttribute('src')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1'
    );
    expect(compiled.querySelector('.yt-active-title')?.textContent).toContain('Highlights Clausura Sub-17');
    expect(compiled.textContent).toContain('04:15');
    expect(compiled.querySelector('.yt-queue-column')).toBeNull();
    expect(compiled.querySelectorAll('a[href*="youtube.com"], a[href*="youtu.be"]').length).toBe(0);
    expect(playedSpy).toHaveBeenCalledWith('dQw4w9WgXcQ');
  });

  it('should render channel playlist queue, switch video on click and paginate with Cargar más videos', () => {
    athleteServiceSpy.getAthleteYouTubeMedia.withArgs('athlete-uuid-1').and.returnValue(of({
      mode: 'CHANNEL',
      sourceTitle: 'Canal Oficial Gabriel Pérez',
      videos: [
        {
          videoId: 'vid11111111',
          title: 'Partido Completo vs Caracas FC',
          thumbnailUrl: 'https://i.ytimg.com/vi/vid11111111/hqdefault.jpg',
          durationSeconds: 5400,
          embeddable: true
        },
        {
          videoId: 'vid22222222',
          title: 'Doblete en Semifinal',
          thumbnailUrl: 'https://i.ytimg.com/vi/vid22222222/hqdefault.jpg',
          durationSeconds: 130,
          embeddable: true
        }
      ],
      nextPageToken: 'TOKEN_PAGE_2',
      hasMore: true
    }));

    athleteServiceSpy.getAthleteYouTubeMedia.withArgs('athlete-uuid-1', 'TOKEN_PAGE_2').and.returnValue(of({
      mode: 'CHANNEL',
      sourceTitle: 'Canal Oficial Gabriel Pérez',
      videos: [
        {
          videoId: 'vid33333333',
          title: 'Entrenamiento Táctico',
          thumbnailUrl: 'https://i.ytimg.com/vi/vid33333333/hqdefault.jpg',
          durationSeconds: 95,
          embeddable: true
        }
      ],
      nextPageToken: null,
      hasMore: false
    }));

    const playedSpy = spyOn(component.videoPlayed, 'emit');
    openModal();

    const compiled = fixture.nativeElement as HTMLElement;
    let items = compiled.querySelectorAll('button.yt-queue-item');
    expect(items.length).toBe(2);
    expect(component.activeVideo()?.videoId).toBe('vid11111111');

    // Switch to second video
    (items[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.activeVideo()?.videoId).toBe('vid22222222');
    expect(playedSpy).toHaveBeenCalledWith('vid22222222');

    // Load more videos
    const loadMoreBtn = compiled.querySelector('button.yt-btn-load-more') as HTMLButtonElement;
    expect(loadMoreBtn).toBeTruthy();
    loadMoreBtn.click();
    fixture.detectChanges();

    items = compiled.querySelectorAll('button.yt-queue-item');
    expect(items.length).toBe(3);
    expect(compiled.querySelector('button.yt-btn-load-more')).toBeNull();
  });

  it('should show friendly in-app notice without external youtube links when embeddable is false', () => {
    athleteServiceSpy.getAthleteYouTubeMedia.and.returnValue(of({
      mode: 'SINGLE_VIDEO',
      sourceTitle: 'Canal Restringido',
      videos: [
        {
          videoId: 'dQw4w9WgXcQ',
          title: 'Clip con inserción bloqueada',
          embeddable: false
        }
      ],
      nextPageToken: null,
      hasMore: false
    }));

    const playedSpy = spyOn(component.videoPlayed, 'emit');
    openModal();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('iframe.yt-embed-iframe')).toBeNull();
    expect(compiled.querySelector('.yt-embed-blocked')).toBeTruthy();
    expect(compiled.textContent).toContain('Reproducción integrada deshabilitada por el autor');
    expect(compiled.querySelectorAll('a').length).toBe(0);
    expect(playedSpy).not.toHaveBeenCalled();
  });

  it('should filter out any malformed videoId (anti-XSS) and never embed invalid IDs', () => {
    athleteServiceSpy.getAthleteYouTubeMedia.and.returnValue(of({
      mode: 'PLAYLIST',
      sourceTitle: 'Test XSS',
      videos: [
        {
          videoId: '"><script>1',
          title: 'Malicious',
          embeddable: true
        }
      ],
      nextPageToken: null,
      hasMore: false
    }));

    openModal();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(component.videos().length).toBe(0);
    expect(compiled.querySelector('iframe')).toBeNull();
    expect(compiled.textContent).toContain('Sin videos públicos disponibles');
  });

  it('should display error message with retry button on API failure and close on Escape restoring body scroll', () => {
    athleteServiceSpy.getAthleteYouTubeMedia.and.returnValue(
      throwError(() => ({ error: { detail: 'Cuota temporal alcanzada en YouTube.' } }))
    );

    const closedSpy = spyOn(component.closed, 'emit');
    openModal();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(document.body.style.overflow).toBe('hidden');
    expect(compiled.textContent).toContain('Cuota temporal alcanzada en YouTube.');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(closedSpy).toHaveBeenCalled();

    component.open = false;
    component.ngOnChanges({
      open: new SimpleChange(true, false, false)
    });
    expect(document.body.style.overflow).not.toBe('hidden');
  });
});
