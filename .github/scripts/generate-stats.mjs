import fs from 'node:fs';
import path from 'node:path';

const USERNAME = process.env.GITHUB_ACTOR || 'YahyaElBaw';
const TOKEN = process.env.GITHUB_TOKEN || '';

const headers = {
  'User-Agent': 'YahyaElBaw-Profile-Stats',
  Accept: 'application/vnd.github+json',
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

const LANG_COLORS = {
  TypeScript: '#3178C6',
  JavaScript: '#F7DF1E',
  Vue: '#41B883',
  Python: '#3572A5',
  Java: '#B07219',
  Kotlin: '#A97BFF',
  'C++': '#F34B7D',
  'C#': '#178600',
  HTML: '#E34C26',
  CSS: '#563D7C',
  Blade: '#F7523F',
  PHP: '#4F5D95',
  Shell: '#89E051',
  Dart: '#00B4AB',
};

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function fetchJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} for ${url}`);
  }
  return res.json();
}

async function main() {
  const user = await fetchJson(`https://api.github.com/users/${USERNAME}`);
  const repos = await fetchJson(
    `https://api.github.com/users/${USERNAME}/repos?per_page=100&type=owner&sort=updated`,
  );

  const ownRepos = repos.filter((r) => !r.fork);
  const totalStars = ownRepos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
  const totalForks = ownRepos.reduce((sum, r) => sum + (r.forks_count || 0), 0);
  const publicRepos = user.public_repos ?? ownRepos.length;
  const followers = user.followers ?? 0;

  // Aggregate language counts across owned repos (and bytes if token available)
  const langMap = new Map();
  for (const repo of ownRepos) {
    if (repo.language) {
      langMap.set(repo.language, (langMap.get(repo.language) || 0) + 1);
    }
  }

  const totalLangCount = Array.from(langMap.values()).reduce((a, b) => a + b, 0) || 1;
  const topLangs = Array.from(langMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({
      name,
      pct: Math.round((count / totalLangCount) * 1000) / 10,
      color: LANG_COLORS[name] || '#818CF8',
    }));

  const statsSvg = `<svg width="460" height="175" viewBox="0 0 460 175" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="GitHub Stats">
  <rect x="0.5" y="0.5" width="459" height="174" rx="12" fill="#0B0D1A" stroke="#312E81"/>
  <text x="24" y="34" fill="#818CF8" font-family="Segoe UI, Ubuntu, sans-serif" font-size="17" font-weight="700">${esc(USERNAME)}'s GitHub Stats</text>

  <g font-family="Segoe UI, Ubuntu, sans-serif" font-size="13.5">
    <circle cx="32" cy="66" r="4" fill="#10B981"/>
    <text x="46" y="70" fill="#CBD5E1">Public Repositories</text>
    <text x="260" y="70" fill="#F8FAFC" font-weight="700">${publicRepos}</text>

    <circle cx="32" cy="94" r="4" fill="#6366F1"/>
    <text x="46" y="98" fill="#CBD5E1">Total Stars Earned</text>
    <text x="260" y="98" fill="#F8FAFC" font-weight="700">${totalStars}</text>

    <circle cx="32" cy="122" r="4" fill="#10B981"/>
    <text x="46" y="126" fill="#CBD5E1">Total Forks</text>
    <text x="260" y="126" fill="#F8FAFC" font-weight="700">${totalForks}</text>

    <circle cx="32" cy="150" r="4" fill="#6366F1"/>
    <text x="46" y="154" fill="#CBD5E1">Followers</text>
    <text x="260" y="154" fill="#F8FAFC" font-weight="700">${followers}</text>
  </g>

  <g transform="translate(345, 52)">
    <circle cx="42" cy="46" r="38" stroke="#1E1B4B" stroke-width="7"/>
    <circle cx="42" cy="46" r="38" stroke="#6366F1" stroke-width="7" stroke-dasharray="190 240" stroke-linecap="round" transform="rotate(-90 42 46)"/>
    <text x="42" y="51" text-anchor="middle" fill="#10B981" font-family="Segoe UI, Ubuntu, sans-serif" font-size="18" font-weight="800">${publicRepos}</text>
    <text x="42" y="102" text-anchor="middle" fill="#94A3B8" font-family="Segoe UI, Ubuntu, sans-serif" font-size="11">REPOS</text>
  </g>
</svg>
`;

  // Build stacked progress bar
  const barWidth = 412;
  const pctSum = topLangs.reduce((s, l) => s + l.pct, 0) || 1;
  let curX = 0;
  const barSegments = topLangs
    .map((l, idx) => {
      const w = idx === topLangs.length - 1 ? barWidth - curX : Math.max(4, Math.round((l.pct / pctSum) * barWidth));
      const seg = `<rect x="${curX}" y="0" width="${w}" height="9" fill="${l.color}"/>`;
      curX += w;
      return seg;
    })
    .join('\n      ');

  const legendItems = topLangs
    .map((l, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 24 + col * 212;
      const y = 92 + row * 28;
      return `<g transform="translate(${x}, ${y})">
    <circle cx="5" cy="-4" r="5" fill="${l.color}"/>
    <text x="17" y="0" fill="#E2E8F0" font-family="Segoe UI, Ubuntu, sans-serif" font-size="13">${esc(l.name)}</text>
    <text x="180" y="0" text-anchor="end" fill="#94A3B8" font-family="Segoe UI, Ubuntu, sans-serif" font-size="12.5" font-weight="600">${l.pct}%</text>
  </g>`;
    })
    .join('\n  ');

  const langsSvg = `<svg width="460" height="175" viewBox="0 0 460 175" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Most Used Languages">
  <rect x="0.5" y="0.5" width="459" height="174" rx="12" fill="#0B0D1A" stroke="#312E81"/>
  <text x="24" y="34" fill="#818CF8" font-family="Segoe UI, Ubuntu, sans-serif" font-size="17" font-weight="700">Most Used Languages</text>
  <defs>
    <clipPath id="bar-clip">
      <rect x="0" y="0" width="${barWidth}" height="9" rx="4.5"/>
    </clipPath>
  </defs>
  <g transform="translate(24, 52)" clip-path="url(#bar-clip)">
    ${barSegments}
  </g>
  ${legendItems}
</svg>
`;

  const outDir = path.resolve('assets');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'stats.svg'), statsSvg, 'utf8');
  fs.writeFileSync(path.join(outDir, 'top-langs.svg'), langsSvg, 'utf8');
  console.log('Generated assets/stats.svg and assets/top-langs.svg');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
