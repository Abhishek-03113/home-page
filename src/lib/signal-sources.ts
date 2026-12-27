/** Public feeds, called straight from the browser. No keys, no proxy. */
import type { GithubRepository } from "@/queries/github-repositories";
import type { Signal, SignalsPage } from "@/queries/signals";
import { readList, writeJSON } from "@/lib/storage";

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${new URL(url).hostname} answered ${res.status}`);
  return (await res.json()) as T;
}

type HnItem = {
  id: number;
  title?: string;
  score?: number;
  descendants?: number;
  time?: number;
  url?: string;
  type?: string;
};

const HN = "https://hacker-news.firebaseio.com/v0";

export async function fetchHackerNews(offset: number, limit: number): Promise<SignalsPage> {
  const ids = await fetchJson<number[]>(`${HN}/topstories.json`);
  const page = ids.slice(offset, offset + limit);
  const items = await Promise.all(
    page.map((id) => fetchJson<HnItem | null>(`${HN}/item/${id}.json`).catch(() => null)),
  );

  const signals = items.flatMap((item): Signal[] => {
    if (!item?.title || item.type !== "story") return [];
    const discussionUrl = `https://news.ycombinator.com/item?id=${item.id}`;
    return [
      {
        id: `hn:${item.id}`,
        source: "hacker_news",
        title: item.title,
        timestamp: new Date((item.time ?? 0) * 1000).toISOString(),
        url: item.url || discussionUrl,
        metadata: {
          points: item.score ?? 0,
          comments: item.descendants ?? 0,
          storyUrl: item.url,
          discussionUrl,
        },
      },
    ];
  });

  return { signals, total: ids.length, hasMore: offset + page.length < ids.length };
}

type GitHubCommit = {
  sha: string;
  html_url: string;
  commit: { message: string; author: { name: string; date: string } | null };
};
type GitHubRuns = {
  workflow_runs: { status: string; conclusion: string | null; html_url: string }[];
};

function actionStatus(status: string, conclusion: string | null): string {
  if (status !== "completed") return status === "in_progress" ? "in_progress" : "queued";
  if (conclusion === "timed_out") return "failure";
  return conclusion ?? "unknown";
}

async function fetchLatestCommit(repo: string): Promise<Signal | null> {
  const base = `https://api.github.com/repos/${repo}`;
  const [commit] = await fetchJson<GitHubCommit[]>(`${base}/commits?per_page=1`);
  if (!commit) return null;

  const run = await fetchJson<GitHubRuns>(
    `${base}/actions/runs?head_sha=${commit.sha}&per_page=1`,
  ).then(
    (data) => data.workflow_runs[0],
    () => undefined,
  );

  const author = commit.commit.author;
  return {
    id: `github:commit:${repo}:${commit.sha}`,
    source: "github",
    title: `${commit.sha.slice(0, 7)} - ${commit.commit.message.split("\n")[0]} - ${author?.name ?? "unknown"}`,
    timestamp: author?.date ?? new Date().toISOString(),
    url: commit.html_url,
    metadata: {
      repository: repo,
      ...(run && {
        actions: { status: actionStatus(run.status, run.conclusion), runUrl: run.html_url },
      }),
    },
  };
}

type CachedCommit = { repo: string; at: number; signal: Signal | null };

const CACHE_KEY = "github-cache";
/**
 * GitHub allows 60 unauthenticated requests an hour per address. Four
 * repositories at two requests each, every 15 minutes, uses 32 of them.
 */
const CACHE_MS = 15 * 60_000;

/** Latest commit per watched repository; one failing repository does not hide the rest. */
export async function fetchGithub(repositories: GithubRepository[]): Promise<Signal[]> {
  const watched = repositories.filter((r) => r.enabled);
  const cache = readList<CachedCommit>(CACHE_KEY, []);

  const results = await Promise.all(
    watched.map(async ({ name }) => {
      const cached = cache.find((c) => c.repo === name);
      if (cached && Date.now() - cached.at < CACHE_MS) return cached;
      try {
        return { repo: name, at: Date.now(), signal: await fetchLatestCommit(name) };
      } catch {
        return cached ?? null;
      }
    }),
  );

  const found = results.filter((r) => r !== null);
  writeJSON(CACHE_KEY, found);
  if (watched.length > 0 && found.length === 0) throw new Error("GitHub unavailable");
  return found
    .flatMap((r) => (r.signal ? [r.signal] : []))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}
