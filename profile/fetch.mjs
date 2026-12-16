import fs from 'node:fs/promises';
import path from 'node:path';

const CONFIG_PATH = path.resolve('profile/config.json');
const OUTPUT_PATH = path.resolve('profile/data/github.json');

const GRAPHQL_ENDPOINT = 'https://api.github.com/graphql';

const QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    name
    followers {
      totalCount
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      totalCount
      nodes {
        name
        stargazerCount
        forkCount
        isPrivate
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalRepositoryContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}
`;

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log('No GITHUB_TOKEN found; skipping GitHub fetch (render.mjs will use sample data where needed).');
    return;
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const login = config.username;

  const response = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${login}-profile-cards`,
    },
    body: JSON.stringify({ query: QUERY, variables: { login } }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub GraphQL error ${response.status}: ${body}`);
  }

  const payload = await response.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL returned errors: ${JSON.stringify(payload.errors)}`);
  }

  const user = payload.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${login}" not found.`);
  }

  const repos = user.repositories?.nodes ?? [];
  const totalStars = repos.reduce((sum, repo) => sum + (repo.stargazerCount || 0), 0);

  const languageTotals = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node?.name;
      if (!name) continue;
      const prev = languageTotals.get(name) ?? { name, color: edge.node.color || '#F5A600', size: 0 };
      prev.size += edge.size || 0;
      languageTotals.set(name, prev);
    }
  }

  const languages = [...languageTotals.values()].sort((a, b) => b.size - a.size);
  const cc = user.contributionsCollection;

  const data = {
    fetchedAt: new Date().toISOString(),
    username: user.login,
    followers: user.followers?.totalCount ?? 0,
    repos: user.repositories?.totalCount ?? 0,
    stars: totalStars,
    commits: (cc?.totalCommitContributions ?? 0) + (cc?.restrictedContributionsCount ?? 0),
    pullRequests: cc?.totalPullRequestContributions ?? 0,
    issues: cc?.totalIssueContributions ?? 0,
    totalContributions: cc?.contributionCalendar?.totalContributions ?? 0,
    weeks: cc?.contributionCalendar?.weeks ?? [],
    languages,
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log(`Saved GitHub stats for ${login} to ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
