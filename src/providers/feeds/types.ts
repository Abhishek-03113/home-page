export type FeedItem = {
  id: string;
  title: string;
  source: string;
  url?: string;
  timeAgo: string;
  points?: number;
  comments?: number;
  muted?: boolean;
};

export interface FeedProvider {
  id: string;
  name: string;
  fetch(): Promise<FeedItem[]>;
}