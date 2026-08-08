import { db } from "../../db/client.ts";
import { githubFetch, requireGitHubEnv } from "../../lib/github.ts";
import type { FetchedSignal, SignalConnector } from "../types.ts";

type GitHubCommit = {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    author: { name: string; date: string } | null;
    committer: { name: string; date: string } | null;
  };
  author: { login: string } | null;
};

type GitHubWorkflowRun = {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  html_url: string;
};

type ActionsMeta = {
  status: string;
  runUrl: string;
  workflowName?: string;
  runId?: number;
  conclusion?: string | null;
};

type GitHubDeployment = {
  id: number;
  environment: string;
  description: string | null;
  created_at: string;
};

type GitHubDeploymentStatus = {
  id: number;
  state: string;
  description: string | null;
  environment: string;
  created_at: string;
  target_url: string | null;
  log_url: string | null;
  environment_url: string | null;
};

type DeploymentMeta = {
  status: string;
  environment: string;
  url: string;
  description?: string | null;
  createdAt?: string;
};

function listEnabledRepoNames(): string[] {
  const rows = db
    .prepare(`SELECT repo_name FROM github_repositories WHERE enabled = 1 ORDER BY repo_name`)
    .all() as Array<{ repo_name: string }>;
  return rows.map((r) => r.repo_name);
}

function mapActionStatus(status: string, conclusion: string | null): string {
  if (status === "queued") return "queued";
  if (status === "in_progress") return "in_progress";
  if (conclusion === "success") return "success";
  if (conclusion === "failure" || conclusion === "timed_out") return "failure";
  if (conclusion === "cancelled" || conclusion === "canceled") return "cancelled";
  return "unknown";
}

function mapDeploymentStatus(state: string): string {
  if (state === "success") return "success";
  if (state === "failure" || state === "error") return "failure";
  if (state === "in_progress") return "in_progress";
  if (state === "queued" || state === "pending") return "queued";
  if (state === "inactive") return "inactive";
  return "unknown";
}

async function fetchActionsForCommit(
  org: string,
  repo: string,
  sha: string,
  token: string,
): Promise<ActionsMeta | undefined> {
  try {
    const data = await githubFetch<{ workflow_runs: GitHubWorkflowRun[] }>(
      `/repos/${encodeURIComponent(org)}/${encodeURIComponent(repo)}/actions/runs?head_sha=${encodeURIComponent(sha)}&per_page=1`,
      token,
    );
    const run = data.workflow_runs?.[0];
    if (!run) return undefined;
    return {
      status: mapActionStatus(run.status, run.conclusion),
      conclusion: run.conclusion,
      runUrl: run.html_url,
      workflowName: run.name,
      runId: run.id,
    };
  } catch {
    return undefined;
  }
}

async function fetchLatestDeployment(
  org: string,
  repo: string,
  token: string,
): Promise<DeploymentMeta | undefined> {
  try {
    const deployments = await githubFetch<GitHubDeployment[]>(
      `/repos/${encodeURIComponent(org)}/${encodeURIComponent(repo)}/deployments?per_page=1`,
      token,
    );
    const deployment = deployments[0];
    if (!deployment) return undefined;

    const statuses = await githubFetch<GitHubDeploymentStatus[]>(
      `/repos/${encodeURIComponent(org)}/${encodeURIComponent(repo)}/deployments/${deployment.id}/statuses?per_page=1`,
      token,
    );
    const status = statuses[0];
    const environment = status?.environment || deployment.environment || "production";
    const url =
      status?.environment_url ||
      status?.target_url ||
      status?.log_url ||
      `https://github.com/${encodeURIComponent(org)}/${encodeURIComponent(repo)}/deployments`;

    return {
      status: mapDeploymentStatus(status?.state ?? "unknown"),
      environment,
      url,
      description: status?.description ?? deployment.description,
      createdAt: status?.created_at ?? deployment.created_at,
    };
  } catch {
    return undefined;
  }
}

function shortHash(sha: string): string {
  return sha.slice(0, 7);
}

function commitTitle(message: string): string {
  return message.split("\n")[0]?.trim() || "Commit";
}

function authorName(commit: GitHubCommit): string {
  return commit.commit.author?.name || commit.author?.login || "unknown";
}

function commitTimestamp(commit: GitHubCommit): string {
  return (
    commit.commit.author?.date ||
    commit.commit.committer?.date ||
    new Date().toISOString()
  );
}

export const githubConnector: SignalConnector = {
  type: "github",

  async fetchSignals(_config, _context) {
    const { token, org } = requireGitHubEnv();
    const repos = listEnabledRepoNames();
    if (repos.length === 0) return [];

    const signals: FetchedSignal[] = [];

    for (const repo of repos) {
      try {
        const commits = await githubFetch<GitHubCommit[]>(
          `/repos/${encodeURIComponent(org)}/${encodeURIComponent(repo)}/commits?per_page=1`,
          token,
        );
        const commit = commits[0];
        if (!commit) continue;

        const hash = shortHash(commit.sha);
        const titleText = commitTitle(commit.commit.message);
        const author = authorName(commit);
        const [actions, deployment] = await Promise.all([
          fetchActionsForCommit(org, repo, commit.sha, token),
          fetchLatestDeployment(org, repo, token),
        ]);

        const metadata: Record<string, unknown> = {
          repository: repo,
          hash,
          commitSha: commit.sha,
          commitTitle: titleText,
          author,
        };
        if (actions) metadata.actions = actions;
        if (deployment) metadata.deployment = deployment;

        const severity =
          actions?.status === "failure" || deployment?.status === "failure"
            ? "error"
            : "info";

        signals.push({
          id: `github:commit:${repo}:${commit.sha}`,
          source: "github",
          type: "commit",
          title: `${hash} - ${titleText} - ${author}`,
          description: repo,
          timestamp: commitTimestamp(commit),
          severity,
          url: commit.html_url,
          metadata,
          dedupeKey: `github:commit:${org}/${repo}:${commit.sha}`,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "GitHub source unavailable";
        console.error(`[signals/github] repo ${repo}:`, message);
      }
    }

    if (signals.length === 0 && repos.length > 0) {
      throw new Error("GitHub source unavailable");
    }

    return signals;
  },
};
