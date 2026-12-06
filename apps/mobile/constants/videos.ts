export interface Video {
  id: string;
  title: string;
  desc?: string;
  description?: string;
  videoUrl: string;
  thumbnail?: any;
  thumbnailUrl?: string;
  duration?: string;
  speaker?: string;
  category?: string;
  views?: number;
  publishedAt?: string;
  createdAt?: string;
}

export const DEFAULT_VIDEOS: Video[] = [];
export const VIDEOS: Video[] = [];
