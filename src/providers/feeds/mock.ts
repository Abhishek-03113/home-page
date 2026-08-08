import { apiGet } from "@/lib/api";
import type { FeedItem, FeedProvider } from "./types";

const items: FeedItem[] = [
  {
    id: "1",
    title: "New liquid glass shaders now available for production interfaces",
    source: "core_news",
    timeAgo: "12m",
    points: 1200,
    comments: 42,
    url: "https://news.ycombinator.com",
  },
  {
    id: "2",
    title: "System load stable at 14% across all distributed edge instances",
    source: "node_stats",
    timeAgo: "2h",
  },
  {
    id: "3",
    title: "Exploring the boundary between physical depth and digital transparency",
    source: "design_lab",
    timeAgo: "5h",
    points: 318,
    comments: 11,
  },
  {
    id: "4",
    title: "Legacy kernel migration completed successfully for all sectors",
    source: "archive",
    timeAgo: "8h",
    muted: true,
  },
];

/**
 * Default provider. Uses the optional server when `VITE_API_URL` is set,
 * otherwise returns static content so the homepage never needs a backend.
 */
export const mockFeedProvider: FeedProvider = {
  id: "signal",
  name: "Signal Feed",
  async fetch() {
    const remote = await apiGet<FeedItem[]>("/feeds/signal");
    return remote ?? items;
  },
};