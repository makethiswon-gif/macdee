/* Discovery-feed regressions: no network, environment secrets, or customer-data writes. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { load } = require('cheerio');
const root = path.resolve(__dirname, '..');
const origin = 'https://www.makethis1.com';
const published = '2026-08-01T00:00:00.000Z';
const tables = {
    lawyers: [{ id: 1, slug: 'real-firm', updated_at: published }, { id: 2, slug: 'qa-hidden', updated_at: published },
        { id: 3, slug: 'empty-firm', updated_at: published }],
    contents: Array.from({ length: 1205 }, (_, id) => ({
        id: String(id).padStart(5, '0'), slug: `post-${id}`, status: 'published', channel: 'macdee',
        title: '제목 & 비교 ]]> 끝', body: '<p>본문 ]]> & 확인</p>', lawyer_id: 1,
        lawyers: { slug: id === 0 ? 'qa-hidden' : 'real-firm' },
        created_at: published, updated_at: published,
    })),
    magazines: Array.from({ length: 96 }, (_, id) => ({
        id: String(id).padStart(4, '0'), slug: id === 0 ? '법무법인-마케팅&운영' : `guide-${id}`,
        status: 'published', title: '제목 & 비교 ]]> 끝', excerpt: '요약 ]]> & 확인',
        body: '## 본문\n\n내용 ]]> & 확인', author: '메이크디스원', cover_image_url: null,
        published_at: published, updated_at: '2026-09-07T12:00:00.000Z',
    })),
};
let failed = false;
const requestedRanges = [], tags = [], slugFilters = [];
function query(table) {
    let rows = [...tables[table]], from = 0, to = 249, limit = 250;
    const sort = [];
    const builder = {
        select() { return this; },
        eq(key, value) { rows = rows.filter(row => row[key] === value); return this; },
        ilike(key, value) {
            assert.equal(key, 'lawyers.slug');
            slugFilters.push(value);
            rows = rows.filter(row => row.lawyers.slug.toLowerCase() === value);
            return this;
        },
        in(key, values) { rows = rows.filter(row => values.includes(row[key])); return this; },
        not(key, operator, value) { rows = rows.filter(row => row[key] !== value); return this; },
        order(key, options = {}) {
            sort.push((a, b) => String(a[key]).localeCompare(String(b[key])) * (options.ascending === false ? -1 : 1));
            rows.sort((a, b) => sort.reduce((result, compare) => result || compare(a, b), 0));
            return this;
        },
        range(a, b) { from = a; to = b; requestedRanges.push([table, a, b]); return this; },
        limit(value) { limit = value; to = value - 1; return this; },
        then(resolve, reject) { return Promise.resolve(failed ? { data: null, error: new Error('fixture outage') } : { data: rows.slice(from, Math.min(to + 1, from + Math.min(limit, 250))), error: null }).then(resolve, reject); },
    };
    return builder;
}
const originalResolve = Module._resolveFilename;
const originalLoad = Module._load;
Module._resolveFilename = function(name, ...args) { return originalResolve.call(this, name.startsWith('@/') ? path.join(root, name.slice(2)) : name, ...args); };
Module._load = function(name, parent, isMain) {
    if (name === '@/lib/supabase/server') return { createServiceClient: () => ({ from: query }) };
    if (name === '@/data/renewal/site') return { SITE_BASE: origin, DEMO_BASE: '', absUrl: route => origin + route };
    if (name === '@/lib/ai-content') return { cleanBody: value => value };
    if (name === 'next/server') return { NextResponse: Response };
    if (name === 'next/cache') return { unstable_cache(fn, keys, options) { tags.push(...options.tags); return fn; } };
    return originalLoad.call(this, name, parent, isMain);
};
Module._extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }, fileName: file }).outputText, file);

(async () => {
    const { validDate, latestDate, cdata, readAllFeedRows } = require('../lib/seo-feeds.ts');
    const { compactSeoDescription, isPublicLawyerSlug, PUBLIC_BLOG_CHANNELS, SITE_SYNC_CHANNEL } = require('../lib/public-content.ts');
    assert.equal(validDate('invalid'), undefined);
    assert.equal(validDate(null), undefined);
    assert.equal(latestDate(['invalid', published, '2025-01-01']), published);
    assert.equal(load(`<x>${cdata('A ]]> B & C')}</x>`, { xmlMode: true })('x').text(), 'A ]]> B & C');
    await assert.rejects(() => readAllFeedRows(async () => ({ data: null, error: new Error('outage') })));
    assert.equal(isPublicLawyerSlug('b69960f8'), false, 'opaque internal IDs are not public lawyer slugs');
    assert.equal(isPublicLawyerSlug('real-firm'), true);
    assert.ok(PUBLIC_BLOG_CHANNELS.includes(SITE_SYNC_CHANNEL), 'site-synced posts must use a publicly rendered channel');
    const description = compactSeoDescription('  전문\n소개 '.repeat(40));
    assert.ok(description.length <= 160 && !description.includes('\n'));

    const sitemap = require('../app/sitemap.xml/route.ts');
    const child = require('../app/sitemaps/[file]/route.ts');
    const getGroup = file => child.GET(null, { params: Promise.resolve({ file }) });
    const { guides } = require('../data/renewal/directory.ts');
    const response = await sitemap.GET();
    assert.equal(response.status, 200);
    const xml = await response.text();
    const $ = load(xml, { xmlMode: true });
    const index = $('sitemapindex > sitemap').toArray().map(node => [$(node).children('loc').text(), $(node).children('lastmod').text()]);
    assert.deepEqual(index, [
        [`${origin}/sitemaps/pages.xml`, ''],
        [`${origin}/sitemaps/blog-real-firm.xml`, published],
        [`${origin}/sitemaps/magazine.xml`, published],
    ]);
    const entries = new Map();
    for (const [url] of index) {
        const file = url.split('/').at(-1);
        requestedRanges.length = 0;
        const result = await getGroup(file);
        assert.equal(result.status, 200, file);
        assert.doesNotMatch(result.headers.get('Cache-Control'), /s-maxage|stale-while-revalidate/);
        const group = load(await result.text(), { xmlMode: true });
        const rows = group('urlset > url').toArray();
        const counts = { 'pages.xml': 14 + guides.length, 'blog-real-firm.xml': 1205, 'magazine.xml': 97 };
        assert.equal(rows.length, counts[file], file);
        assert.deepEqual([...new Set(requestedRanges.map(([table]) => table))], [file === 'magazine.xml' ? 'magazines' : 'contents']);
        if (file === 'pages.xml') assert.ok(requestedRanges.every(([, , to]) => to < 25), 'Hub dates need only recent rows');
        if (file === 'blog-real-firm.xml') {
            assert.ok(requestedRanges.some(([, from]) => from >= 1000));
            assert.ok(slugFilters.length && slugFilters.every(slug => slug === 'real-firm'));
            assert.deepEqual(tags, ['lawyer-blog', 'lawyer-blog-list:1', 'lawyer-blog:1']);
        }
        for (const node of rows) {
            const loc = group(node).children('loc').text();
            assert.ok(!entries.has(loc), `Duplicate URL ${loc}`);
            entries.set(loc, group(node).children('lastmod').text());
        }
    }
    assert.ok(entries.has(`${origin}/blog/real-firm/post-1204`));
    assert.equal(entries.get(`${origin}/blog`), published, '변호사 블로그 목록(/blog) — 가장 최근 블로그 글 날짜');
    assert.ok([...entries.keys()].every(url => !/qa-hidden|empty-firm|\/renewal|\/admin/.test(url)));
    assert.equal(entries.get(origin), '');
    assert.equal(entries.get(`${origin}/about`), '');
    assert.equal(entries.get(`${origin}/lawfirm-marketing`), '');
    assert.equal(entries.get(`${origin}/magazine/guide-1`), published);
    assert.equal(entries.get(`${origin}/magazine`), published);
    assert.ok(entries.has(`${origin}/magazine/${encodeURIComponent('법무법인-마케팅&운영')}`));
    assert.equal(await (await sitemap.GET()).text(), xml, 'requests must not invent new modification dates');
    requestedRanges.length = 0;
    for (const file of ['blog-qa-hidden.xml', 'blog-%.xml', 'blog-real_firm.xml', 'pages', 'unknown.xml']) {
        assert.equal((await getGroup(file)).status, 404, file);
    }
    assert.equal(requestedRanges.length, 0, 'Invalid and private groups are rejected before any reads');
    tags.length = 0;
    assert.equal((await getGroup('blog-empty-firm.xml')).status, 404);
    assert.ok(tags.includes('lawyer-blog-hub'), 'First publication clears the cached 404');
    const first = { ...tables.contents[1], id: 'new', lawyer_id: 3, lawyers: { slug: 'Empty-Firm' }, channel: 'google', slug: null };
    tables.contents.push(first, { ...first, id: 'draft', status: 'draft' }, { ...first, id: 'social', channel: 'instagram' });
    const newlyPublished = load(await (await getGroup('blog-empty-firm.xml')).text(), { xmlMode: true });
    assert.deepEqual(newlyPublished('urlset > url > loc').toArray().map(el => newlyPublished(el).text()),
        [`${origin}/blog/Empty-Firm`, `${origin}/blog/Empty-Firm/new`]);
    first.status = 'draft';
    assert.equal((await getGroup('blog-empty-firm.xml')).status, 404, 'Unpublishing the only public post removes this group');
    assert.equal(await (await sitemap.GET()).text(), xml);

    const updated = '2026-08-02T00:00:00.000Z';
    const hidden = Array.from({ length: 30 }, (_, i) => ({ ...tables.contents[0], id: `hidden-${i}`, updated_at: '2026-08-03T00:00:00.000Z' }));
    const saved = tables.contents;
    tables.contents = [...hidden, { ...tables.contents[1], updated_at: updated }, tables.contents[2]];
    const pages = load(await (await getGroup('pages.xml')).text(), { xmlMode: true });
    assert.equal(pages('url > lastmod').text(), updated, 'Skip entire batches of newer private rows');
    tables.contents = hidden;
    assert.ok(!(await (await getGroup('pages.xml')).text()).includes(`${origin}/blog</loc>`), 'No public posts, no blog hub');
    tables.contents = saved;

    const rss = require('../app/rss.xml/route.ts');
    const feedResponse = await rss.GET();
    assert.equal(feedResponse.status, 200);
    const feed = load(await feedResponse.text(), { xmlMode: true });
    assert.equal(feed('item').length, 99);
    assert.equal(feed('item title').first().text(), '제목 & 비교 ]]> 끝');
    assert.ok(feed('item description').first().text().includes(']]>'));
    assert.equal(feed('channel > lastBuildDate').text(), new Date(published).toUTCString());
    assert.ok(feed('item link').toArray().every(node => feed(node).text().startsWith(origin)));

    failed = true;
    assert.equal((await sitemap.GET()).status, 503);
    for (const file of ['pages.xml', 'magazine.xml', 'blog-real-firm.xml']) assert.equal((await getGroup(file)).status, 503, file);
    assert.equal((await rss.GET()).status, 503);
    console.log(`PASS SEO feeds: sitemap index, ${entries.size} URLs, isolated group reads and cache tags, publication/removal, canonical URLs and real dates, RSS, CDATA, 503 on query failure (no network/DB writes).`);
})().catch(error => { console.error(error); process.exitCode = 1; });
