import type { Favorite, FavoriteCategory } from "@/queries/favorites";

const seeds: [id: string, title: string, url: string, category: FavoriteCategory][] = [
  ["gpt", "ChatGPT", "https://chatgpt.com", "work"],
  ["claude", "Claude", "https://claude.ai", "work"],
  ["gh", "GitHub", "https://github.com", "work"],
  ["azure", "Azure", "https://portal.azure.com/", "work"],
  ["velocity", "Velocity", "http://localhost:37801/", "work"],
  ["dev", "Dev", "http://localhost:5173", "work"],
  ["wa", "WhatsApp", "https://web.whatsapp.com", "social"],
  ["ig", "Instagram", "https://instagram.com", "social"],
  ["li", "LinkedIn", "https://www.linkedin.com/feed/", "social"],
  ["x", "X", "https://x.com", "social"],
  ["yt", "YouTube", "https://youtube.com", "media"],
  ["nf", "Netflix", "https://www.netflix.com", "media"],
  ["lb", "Letterboxd", "https://letterboxd.com", "media"],
  ["chess", "Chess.com", "https://www.chess.com", "media"],
  ["lichess", "Lichess", "https://lichess.org", "media"],
  ["gmail", "Gmail", "https://mail.google.com", "productivity"],
  ["meet", "Google Meet", "https://meet.google.com", "productivity"],
  ["calendar", "Google Calendar", "https://calendar.google.com", "productivity"],
  ["hn", "Hacker News", "https://news.ycombinator.com", "reading"],
  ["rd", "Reddit", "https://reddit.com", "reading"],
];

/** Shown until the user changes anything; the first edit saves the whole list. */
export const defaultFavorites: Favorite[] = seeds.map(([id, title, url, category], position) => ({
  id,
  title,
  url,
  category,
  hidden: false,
  position,
}));
