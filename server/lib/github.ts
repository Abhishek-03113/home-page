/** Server-only GitHub credentials. Never return these to the client. */
export function requireGitHubEnv(): { token: string; org: string } {
  const token = process.env.GITHUB_TOKEN?.trim();
  const org = process.env.GITHUB_ORGANIZATION?.trim();
  if (!token || !org) {
    throw new Error("GitHub source unavailable");
  }
  return { token, org };
}

export async function githubFetch<T>(path: string, token: string): Promise<T> {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "ap3x-signals",
    },
  });

  if (!res.ok) {
    throw new Error("GitHub source unavailable");
  }

  return (await res.json()) as T;
}

/** Verify repo exists in the configured org. Does not expose org/token. */
export async function verifyGithubRepository(repoName: string): Promise<boolean> {
  const { token, org } = requireGitHubEnv();
  const res = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(org)}/${encodeURIComponent(repoName)}`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "ap3x-signals",
      },
    },
  );
  if (res.status === 404) return false;
  if (!res.ok) throw new Error("GitHub source unavailable");
  return true;
}
