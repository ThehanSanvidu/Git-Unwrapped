// Fetch a user's year from the GitHub GraphQL API.
// Needs GITHUB_TOKEN: a free fine-grained token with NO extra permissions (public data only).

const QUERY = `
query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    login name avatarUrl
    followers { totalCount }
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalPullRequestReviewContributions
      totalRepositoriesWithContributedCommits
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount weekday } }
      }
      commitContributionsByRepository(maxRepositories: 25) {
        repository { nameWithOwner stargazerCount primaryLanguage { name color } }
        contributions { totalCount }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false,
                 orderBy: { field: PUSHED_AT, direction: DESC }) {
      nodes { name pushedAt createdAt stargazerCount primaryLanguage { name color } }
    }
  }
}`;

export class GitHubError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

export async function fetchGitHubYear(login, year) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new GitHubError("Server is missing GITHUB_TOKEN", 500);

  const from = `${year}-01-01T00:00:00Z`;
  const now = new Date();
  const end = new Date(`${year}-12-31T23:59:59Z`);
  const to = (now < end ? now : end).toISOString();

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "git-unwrapped",
    },
    body: JSON.stringify({ query: QUERY, variables: { login, from, to } }),
  });
  if (!res.ok) throw new GitHubError(`GitHub API error ${res.status}`, 502);
  const json = await res.json();
  if (json.errors?.some((e) => e.type === "NOT_FOUND") || !json.data?.user) {
    throw new GitHubError(`No GitHub user called "${login}"`, 404);
  }
  if (json.errors) throw new GitHubError(json.errors[0].message, 502);
  return json.data.user;
}
