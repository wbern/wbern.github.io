// Lists every public wbern repository with the GitHub topic "showcase".
// Title, text and picture come from the Open Graph tags on each project's own page.
const SEARCH = 'https://api.github.com/search/repositories?per_page=100&q=user:wbern+topic:showcase';
const ALL = 'https://api.github.com/users/wbern/repos?per_page=100&sort=pushed';
const CACHE = 'showcase-v3';
const FRESH_MS = 10 * 60 * 1000;

function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
}

const WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
const count = (n, unit) => `${WORDS[n] || n} ${unit}${n === 1 ? '' : 's'}`;

export function whenMade(made, now = new Date()) {
    const date = new Date(made);
    const months =
        (now.getFullYear() - date.getUTCFullYear()) * 12 + now.getMonth() - date.getUTCMonth();
    const month = date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    if (months <= 0) return 'Made this month';
    if (months === 1) return `Made last month, in ${month}`;
    if (months < 12) return `Made in ${month}, ${count(months, 'month')} ago`;
    const years = Math.floor(months / 12);
    const rest = months % 12;
    const ago =
        rest >= 9 ? `almost ${count(years + 1, 'year')}`
        : rest >= 3 ? `over ${years === 1 ? 'a year' : count(years, 'year')}`
        : `about ${years === 1 ? 'a year' : count(years, 'year')}`;
    return `Made in ${month}, ${ago} ago${months >= 36 ? ', so expect rough edges' : ''}`;
}

function card(entry) {
    const thumb = el('div', { className: 'thumb', ariaHidden: 'true' });
    if (entry.image) {
        const img = el('img', { src: entry.image, alt: '', width: 1200, height: 630 });
        img.onerror = () => thumb.replaceChildren(entry.title);
        thumb.append(img);
    } else if (!entry.pending) {
        thumb.textContent = entry.title;
    }
    const text = el('div', { className: 'text', lang: entry.lang || '' },
        el('h3', { lang: entry.titleLang || '', textContent: entry.title }),
        el('p', { className: 'made', lang: 'en', textContent: whenMade(entry.made) }),
        el('p', { textContent: entry.description || '' }));
    return el('li', {}, el('a', { href: entry.url }, thumb, text));
}

function render(entries) {
    const sorted = [...entries].sort((a, b) => b.made.localeCompare(a.made));
    for (const [id, isGame] of [['games', true], ['other', false]]) {
        const list = sorted.filter((e) => e.game === isGame);
        document.getElementById(id).replaceChildren(...list.map(card));
        document.getElementById(id).closest('section').hidden = !list.length;
    }
}

// What GitHub knows, shown until the project's own page has answered.
function fromRepo(repo) {
    const isWeb = /^https?:\/\//.test(repo.homepage || '');
    return {
        url: isWeb ? repo.homepage.replace(/^http:/, 'https:') : `https://pages.bernting.se/${repo.name}/`,
        title: repo.name.replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase()),
        description: repo.description,
        about: repo.description,
        made: repo.created_at,
        game: repo.topics.includes('game'),
        pending: true,
    };
}

async function readHead(response) {
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let html = '';
    while (!/<\/head>|<body/i.test(html)) {
        const { done, value } = await reader.read();
        if (done) break;
        html += value;
    }
    reader.cancel().catch(() => {});
    return new DOMParser().parseFromString(html, 'text/html');
}

async function withPage(entry) {
    const result = { ...entry, pending: false };
    try {
        const response = await fetch(entry.url, { signal: AbortSignal.timeout(8000) });
        if (!response.ok) return result;
        const page = await readHead(response);
        const meta = (name) =>
            page.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.content.trim();
        const title = meta('og:title') || page.title.trim();
        const image = meta('og:image');
        const made = meta('dcterms.created');
        // "Lotta — a longer tagline" becomes "Lotta".
        if (title) result.title = title.split(' — ')[0];
        const lang = page.documentElement.lang;
        const text = meta('og:description') || meta('description');
        // This index is in English, so GitHub's description wins for pages in other languages.
        const foreign = lang && !lang.startsWith('en') && entry.about;
        result.description = foreign ? entry.about : text || entry.about;
        if (image) result.image = new URL(image, response.url).href;
        if (made && !isNaN(new Date(made))) result.made = made;
        result.lang = foreign ? '' : lang;
        result.titleLang = lang;
    } catch {
        // The page can't be read from here, so what GitHub knows will do.
    }
    return result;
}

async function findRepos() {
    const get = async (url) => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
        return response.json();
    };
    let repos;
    try {
        repos = (await get(SEARCH)).items;
    } catch {
        // Search has its own, tighter rate limit.
        repos = (await get(ALL)).filter((r) => r.topics.includes('showcase'));
    }
    return repos.filter((r) => r.has_pages || r.homepage);
}

function readCache() {
    try {
        return JSON.parse(localStorage.getItem(CACHE)) || {};
    } catch {
        return {};
    }
}

async function start() {
    const { entries: cached = [], at = 0 } = readCache();
    if (cached.length) render(cached);
    if (cached.length && Date.now() - at < FRESH_MS) return;

    let entries;
    try {
        entries = (await findRepos()).map(fromRepo);
    } catch (error) {
        console.warn(error);
        if (!cached.length) document.getElementById('offline').hidden = false;
        return;
    }
    // Keep showing the last known version of a project while its page loads.
    entries = entries.map((e) => ({ ...e, ...cached.find((c) => c.url === e.url), about: e.about, game: e.game }));
    render(entries);
    await Promise.all(entries.map(async (entry, i) => {
        entries[i] = await withPage(entry);
        if (JSON.stringify(entries[i]) !== JSON.stringify(entry)) render(entries);
    }));
    try {
        localStorage.setItem(CACHE, JSON.stringify({ at: Date.now(), entries }));
    } catch {
        // Storage is blocked; the next visit just asks again.
    }
}

start();
