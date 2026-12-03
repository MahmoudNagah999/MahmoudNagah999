// Generates static SVGs into /assets from data/profile.json.
// Stats are fetched from the GitHub GraphQL API when GH_TOKEN is set.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const data = JSON.parse(fs.readFileSync(path.join(root, "data/profile.json"), "utf8"));
const out = (f, s) => fs.writeFileSync(path.join(root, "assets", f), s);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const SANS = "'Segoe UI', Helvetica, Arial, sans-serif";
const MONO = "'Fira Code', 'Consolas', monospace";

// ---------- header ----------
out("header.svg", `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="200" viewBox="0 0 900 200" role="img" aria-label="${esc(data.name)} · ${esc(data.title)}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#111827"/><stop offset="0.55" stop-color="#1d4ed8"/><stop offset="1" stop-color="#06b6d4"/>
    </linearGradient>
  </defs>
  <rect width="900" height="200" rx="16" fill="url(#g)"/>
  <text x="450" y="85" text-anchor="middle" font-family="${SANS}" font-size="40" font-weight="700" fill="#fff">${esc(data.name)}</text>
  <text x="450" y="122" text-anchor="middle" font-family="${SANS}" font-size="20" fill="#e0f2fe">${esc(data.title)}</text>
  <text x="450" y="154" text-anchor="middle" font-family="${MONO}" font-size="14" fill="#bae6fd">${esc(data.tagline)}</text>
</svg>`);

// ---------- focus cards ----------
{
  const n = data.focus.length, w = 280, gap = 20, total = n * w + (n - 1) * gap;
  const cards = data.focus.map((c, i) => `
  <g transform="translate(${i * (w + gap)},0)">
    <rect width="${w}" height="110" rx="12" fill="#0f172a" stroke="#1e3a8a"/>
    <rect width="4" height="110" rx="2" fill="#38bdf8"/>
    <text x="22" y="42" font-family="${SANS}" font-size="17" font-weight="700" fill="#e2e8f0">${esc(c.title)}</text>
    <text x="22" y="72" font-family="${SANS}" font-size="13" fill="#94a3b8">${esc(c.items)}</text>
  </g>`).join("");
  out("focus.svg", `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="110" viewBox="0 0 ${total} 110" role="img" aria-label="Focus areas">${cards}\n</svg>`);
}

// ---------- tools pills ----------
{
  let x = 0; const h = 34, gap = 10;
  const pills = data.tools.map((t) => {
    const w = Math.round(t.length * 8.5 + 28);
    const g = `<g transform="translate(${x},0)"><rect width="${w}" height="${h}" rx="17" fill="#0f172a" stroke="#38bdf8" stroke-opacity=".5"/><text x="${w / 2}" y="22" text-anchor="middle" font-family="${MONO}" font-size="13" fill="#e2e8f0">${esc(t)}</text></g>`;
    x += w + gap; return g;
  }).join("");
  const total = x - gap;
  out("tools.svg", `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="${h}" viewBox="0 0 ${total} ${h}" role="img" aria-label="Tools">${pills}</svg>`);
}

// ---------- stats (needs GH_TOKEN) ----------
async function stats() {
  const token = process.env.GH_TOKEN;
  if (!token) { console.log("GH_TOKEN not set, skipping stats.svg"); return; }
  const to = new Date(), from = new Date(to); from.setFullYear(to.getFullYear() - 1);
  const q = `query($u:String!,$f:DateTime!,$t:DateTime!){user(login:$u){contributionsCollection(from:$f,to:$t){contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: q, variables: { u: data.username, f: from.toISOString(), t: to.toISOString() } }),
  });
  const json = await res.json();
  const cal = json?.data?.user?.contributionsCollection?.contributionCalendar;
  if (!cal) throw new Error("GraphQL failed: " + JSON.stringify(json));
  const days = cal.weeks.flatMap((w) => w.contributionDays).sort((a, b) => a.date.localeCompare(b.date));
  let longest = 0, run = 0;
  for (const d of days) { run = d.contributionCount > 0 ? run + 1 : 0; longest = Math.max(longest, run); }
  let i = days.length - 1;
  if (days[i] && days[i].contributionCount === 0) i--; // today may still be empty
  let current = 0;
  while (i >= 0 && days[i].contributionCount > 0) { current++; i--; }

  const items = [
    ["Contributions (last year)", cal.totalContributions],
    ["Current streak", `${current} days`],
    ["Longest streak", `${longest} days`],
  ];
  const w = 280, gap = 20, total = 3 * w + 2 * gap;
  const cards = items.map(([label, val], k) => `
  <g transform="translate(${k * (w + gap)},0)">
    <rect width="${w}" height="100" rx="12" fill="#0f172a" stroke="#1e3a8a"/>
    <text x="${w / 2}" y="50" text-anchor="middle" font-family="${SANS}" font-size="30" font-weight="700" fill="#38bdf8">${esc(val)}</text>
    <text x="${w / 2}" y="78" text-anchor="middle" font-family="${SANS}" font-size="13" fill="#94a3b8">${esc(label)}</text>
  </g>`).join("");
  out("stats.svg", `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="100" viewBox="0 0 ${total} 100" role="img" aria-label="GitHub contribution stats">${cards}\n</svg>`);
}
await stats();
console.log("assets built");
