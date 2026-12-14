export type YouTubeSourceMode = 'SINGLE_VIDEO' | 'PLAYLIST' | 'CHANNEL';

export interface YouTubeVideoItem {
  videoId: string;
  title: string;
  thumbnailUrl?: string | null;
  publishedAt?: string | null;
  durationSeconds?: number | null;
  embeddable: boolean;
}

export interface YouTubeMediaResponse {
  mode: YouTubeSourceMode;
  sourceTitle?: string | null;
  videos: YouTubeVideoItem[];
  nextPageToken?: string | null;
  hasMore: boolean;
}
