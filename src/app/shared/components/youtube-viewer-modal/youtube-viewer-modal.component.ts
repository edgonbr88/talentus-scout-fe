import {
  Component,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  PLATFORM_ID,
  SimpleChanges,
  computed,
  inject,
  signal
} from '@angular/core';
import { CommonModule, DatePipe, isPlatformBrowser } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { AthleteService } from '../../../core/services/athlete.service';
import {
  YouTubeMediaResponse,
  YouTubeSourceMode,
  YouTubeVideoItem
} from '../../../core/models/youtube-media.model';

@Component({
  selector: 'app-youtube-viewer-modal',
  imports: [CommonModule, DatePipe],
  templateUrl: './youtube-viewer-modal.component.html',
  styleUrls: ['./youtube-viewer-modal.component.css']
})
export class YouTubeViewerModalComponent implements OnChanges, OnDestroy {
  public static readonly VALID_VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

  private athleteService = inject(AthleteService);
  private sanitizer = inject(DomSanitizer);
  private platformId = inject(PLATFORM_ID);

  private previousBodyOverflow: string | null = null;

  @Input() open = false;
  @Input() athleteId: string | null = null;
  @Input() athleteName = '';

  @Output() closed = new EventEmitter<void>();
  @Output() videoPlayed = new EventEmitter<string>();

  public isLoading = signal<boolean>(false);
  public isLoadingMore = signal<boolean>(false);
  public errorMessage = signal<string | null>(null);
  public loadMoreError = signal<string | null>(null);

  public mode = signal<YouTubeSourceMode>('SINGLE_VIDEO');
  public sourceTitle = signal<string | null>(null);
  public videos = signal<YouTubeVideoItem[]>([]);
  public activeVideo = signal<YouTubeVideoItem | null>(null);
  public nextPageToken = signal<string | null>(null);
  public hasMore = signal<boolean>(false);

  public isListMode = computed(() => {
    const currentMode = this.mode();
    return currentMode === 'PLAYLIST' || currentMode === 'CHANNEL';
  });

  public modeLabel = computed(() => {
    switch (this.mode()) {
      case 'CHANNEL':
        return 'Canal de YouTube';
      case 'PLAYLIST':
        return 'Lista de reproducción';
      default:
        return 'Video destacado';
    }
  });

  public activeSafeEmbedUrl = computed<SafeResourceUrl | null>(() => {
    const active = this.activeVideo();
    if (!active || !active.embeddable || !this.isValidVideoId(active.videoId)) {
      return null;
    }
    const embedUrl = `https://www.youtube-nocookie.com/embed/${active.videoId}?rel=0&modestbranding=1`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(embedUrl);
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['open']) {
      if (this.open) {
        this.lockBodyScroll();
        if (this.athleteId && isPlatformBrowser(this.platformId)) {
          this.loadInitialMedia();
        }
      } else {
        this.unlockBodyScroll();
        this.activeVideo.set(null);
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

  public isValidVideoId(videoId?: string | null): boolean {
    return Boolean(videoId && YouTubeViewerModalComponent.VALID_VIDEO_ID_REGEX.test(videoId));
  }

  public loadInitialMedia(): void {
    if (!this.athleteId) {
      return;
    }
    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.loadMoreError.set(null);
    this.videos.set([]);
    this.activeVideo.set(null);
    this.nextPageToken.set(null);
    this.hasMore.set(false);

    this.athleteService.getAthleteYouTubeMedia(this.athleteId).subscribe({
      next: (resp: YouTubeMediaResponse) => {
        const sanitizedVideos = (resp.videos || []).filter((v) => this.isValidVideoId(v.videoId));
        this.mode.set(resp.mode || 'SINGLE_VIDEO');
        this.sourceTitle.set(resp.sourceTitle || null);
        this.videos.set(sanitizedVideos);
        this.nextPageToken.set(resp.nextPageToken || null);
        this.hasMore.set(Boolean(resp.hasMore && resp.nextPageToken));
        this.isLoading.set(false);

        if (sanitizedVideos.length > 0) {
          const firstEmbeddable = sanitizedVideos.find((v) => v.embeddable) || sanitizedVideos[0];
          this.activateVideo(firstEmbeddable);
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        const backendMsg = err?.error?.detail || err?.error?.message;
        this.errorMessage.set(
          backendMsg || 'No se pudieron cargar los videos de YouTube en este momento. Intenta nuevamente.'
        );
      }
    });
  }

  public loadMoreVideos(): void {
    const token = this.nextPageToken();
    if (!this.athleteId || !token || this.isLoadingMore()) {
      return;
    }

    this.isLoadingMore.set(true);
    this.loadMoreError.set(null);

    this.athleteService.getAthleteYouTubeMedia(this.athleteId, token).subscribe({
      next: (resp: YouTubeMediaResponse) => {
        const current = this.videos();
        const existingIds = new Set(current.map((v) => v.videoId));
        const incoming = (resp.videos || []).filter(
          (v) => this.isValidVideoId(v.videoId) && !existingIds.has(v.videoId)
        );
        this.videos.set([...current, ...incoming]);
        this.nextPageToken.set(resp.nextPageToken || null);
        this.hasMore.set(Boolean(resp.hasMore && resp.nextPageToken));
        this.isLoadingMore.set(false);
      },
      error: (err) => {
        this.isLoadingMore.set(false);
        const backendMsg = err?.error?.detail || err?.error?.message;
        this.loadMoreError.set(
          backendMsg || 'No se pudieron cargar más videos. Intenta nuevamente.'
        );
      }
    });
  }

  public selectVideo(video: YouTubeVideoItem): void {
    if (!this.isValidVideoId(video.videoId)) {
      return;
    }
    if (this.activeVideo()?.videoId === video.videoId) {
      return;
    }
    this.activateVideo(video);
  }

  public formatDuration(durationSeconds?: number | null): string | null {
    if (durationSeconds === null || durationSeconds === undefined || durationSeconds <= 0) {
      return null;
    }
    const total = Math.floor(durationSeconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const pad = (n: number) => n.toString().padStart(2, '0');
    if (hours > 0) {
      return `${hours}:${pad(minutes)}:${pad(seconds)}`;
    }
    return `${pad(minutes)}:${pad(seconds)}`;
  }

  public close(): void {
    this.closed.emit();
  }

  private activateVideo(video: YouTubeVideoItem): void {
    this.activeVideo.set(video);
    if (video.embeddable) {
      this.videoPlayed.emit(video.videoId);
    }
  }

  private lockBodyScroll(): void {
    if (!isPlatformBrowser(this.platformId) || typeof document === 'undefined') {
      return;
    }
    if (this.previousBodyOverflow === null) {
      this.previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
  }

  private unlockBodyScroll(): void {
    if (!isPlatformBrowser(this.platformId) || typeof document === 'undefined') {
      return;
    }
    if (this.previousBodyOverflow !== null) {
      document.body.style.overflow = this.previousBodyOverflow;
      this.previousBodyOverflow = null;
    }
  }
}
