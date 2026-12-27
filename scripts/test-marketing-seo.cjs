// HTTP-only SEO checks against server-rendered HTML. Never authenticates or submits data.
// Start local Next with RENEWAL_QA_READ_ONLY=1, then run with the same variable:
//   node scripts/test-marketing-seo.cjs http://localhost:3106
// Public audits never request article pages because the production renderer records views:
//   node scripts/test-marketing-seo.cjs https://www.makethis1.com --audit
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Node runs this standalone .cjs test without transpilation.
const { load } = require('cheerio');

const origin = new URL(process.argv[2] || 'http://localhost:3106').origin;
const audit = process.argv.includes('--audit');
const canonicalOrigin = 'https://www.makethis1.com';
const local = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname);
const canCheckArticles = local && process.env.RENEWAL_QA_READ_ONLY === '1';
const hub = '/lawfirm-marketing';
const originalServices = ['/naver-ads', '/lawfirm-seo', '/geo', '/lawfirm-blog', '/lawfirm-website', '/conversion'];
// Keep an independent list so a missing card and a missing sitemap entry cannot hide the same page.
const guides = [
    'lawyer-ads', 'law-firm-ads', 'cost', 'agency', 'opening', 'brand', 'handover', 'place',
    'google-ads', 'blog-recovery', 'case-content', 'youtube', 'social', 'landing', 'intake',
    'professional', 'tax', 'labor', 'patent', 'accounting', 'scrivener',
].map(slug => `${hub}/${slug}`);
const services = [...originalServices, ...guides];
const routes = ['/', '/about', '/magazine', '/blog', hub, ...services, '/work', '/contact', '/consult', '/upgrade'];
const report = { origin, mode: audit ? 'audit' : 'assert', pages: [], sitemap: {}, pagination: {}, articles: [], failures: [] };

function check(condition, description) {
    if (!condition) report.failures.push(description);
}

function normalizedUrl(value) {
    try {
        const url = new URL(value, canonicalOrigin);
        return decodeURI(url.href).replace(/\/$/, '');
    } catch {
        return value;
    }
}

async function get(route) {
    const url = new URL(route, origin);
    if (url.origin !== origin) throw new Error('Refusing a cross-origin request');
    if (!canCheckArticles && url.pathname.startsWith('/magazine/')) throw new Error('Article requests require local read-only mode');
    const response = await fetch(url, {
        redirect: 'manual',
        headers: { 'User-Agent': 'Googlebot', 'Cache-Control': 'no-cache' },
        signal: AbortSignal.timeout(45000),
    });
    return { response, body: await response.text() };
}

function articleLinks($) {
    return [...new Set($('main a[href]').toArray().map(element => $(element).attr('href')).filter(href => {
        const url = new URL(href, origin);
        return url.origin === origin && /^\/magazine\/[^/]+$/.test(url.pathname);
    }).map(href => new URL(href, origin).pathname))];
}

function applicableRobotsRules(body, agent) {
    const groups = [];
    let group = { agents: [], rules: [] };
    for (const raw of body.split(/\r?\n/)) {
        const line = raw.replace(/#.*$/, '').trim();
        const match = line.match(/^user-agent:\s*(.+)$/i);
        if (match) {
            if (group.rules.length) { groups.push(group); group = { agents: [], rules: [] }; }
            group.agents.push(match[1].toLowerCase());
        } else if (/^(allow|disallow):/i.test(line)) group.rules.push(line);
    }
    if (group.agents.length) groups.push(group);
    const specific = groups.filter(value => value.agents.includes(agent.toLowerCase()));
    return (specific.length ? specific : groups.filter(value => value.agents.includes('*'))).flatMap(value => value.rules);
}

function inspectHtml(route, result, expectedCanonical = canonicalOrigin + route) {
    const { response, body } = result;
    const $ = load(body);
    const titles = $('title').not('svg title');
    const title = titles.text().trim();
    const description = ($('meta[name="description"]').attr('content') || '').trim();
    const canonical = $('link[rel="canonical"]').attr('href') || '';
    const directives = $('meta[name="robots"], meta[name="googlebot"]').toArray().map(element => $(element).attr('content') || '');
    const headerRobots = response.headers.get('x-robots-tag') || '';
    const h1 = $('h1').text().replace(/\s+/g, ' ').trim();
    const content = $('main').clone();
    content.find('script, style, noscript').remove();
    const textLength = content.text().replace(/\s+/g, ' ').trim().length;
    const jsonLdTypes = [];
    $('script[type="application/ld+json"]').each((index, element) => {
        try {
            const data = JSON.parse($(element).html() || '');
            const nodes = Array.isArray(data) ? data : [data, ...(data['@graph'] || [])];
            jsonLdTypes.push(...nodes.map(node => node['@type']).filter(Boolean).flat());
        } catch {
            check(false, `${route}: invalid JSON-LD block ${index + 1}`);
        }
    });
    check(response.status === 200, `${route}: expected HTTP 200, got ${response.status}`);
    check(titles.length === 1 && title.length > 0, `${route}: expected one nonempty title in original HTML`);
    check($('meta[name="description"]').length === 1 && description.length > 0, `${route}: expected one nonempty description`);
    check($('link[rel="canonical"]').length === 1, `${route}: expected one canonical`);
    check(canonical.startsWith(canonicalOrigin) && normalizedUrl(canonical) === normalizedUrl(expectedCanonical), `${route}: canonical is ${canonical}, expected ${expectedCanonical}`);
    check(![...directives, headerRobots].some(value => /\bnoindex\b|\bnone\b/i.test(value)), `${route}: blocked from Google indexing`);
    check($('h1').length === 1 && h1.length > 0, `${route}: expected one nonempty H1 in original HTML`);
    check(textLength > 100, `${route}: insufficient original HTML main content (${textLength} characters)`);
    const details = { route, status: response.status, title, description, canonical, robots: directives, headerRobots, h1, htmlTextLength: textLength, jsonLdTypes };
    report.pages.push(details);
    return $;
}

function inspectDirectory(result) {
    const $ = load(result?.body || '');
    const links = $('main #service-results a[href]').toArray();
    const linked = new Set();
    check($('main #service-results').length === 1, `${hub}: missing or duplicate service directory`);
    for (const element of links) {
        const href = $(element).attr('href');
        const url = URL.canParse(href, origin) ? new URL(href, origin) : null;
        if (!url || url.origin !== origin || !services.includes(url.pathname) || url.search || url.hash) {
            check(false, `${hub}: unexpected service link ${href}`);
            continue;
        }
        check(!linked.has(url.pathname), `${hub}: duplicate service link ${href}`);
        linked.add(url.pathname);
    }
    for (const route of services) check(linked.has(route), `${hub}: missing service link ${route}`);
    const inspected = report.pages.filter(page => services.includes(page.route));
    check(linked.size === 27 && inspected.length === 27, 'Expected 27 linked and inspected services');
    for (const field of ['title', 'description', 'canonical', 'h1']) {
        const seen = new Map();
        for (const page of inspected) {
            const value = page[field].replace(/\s+/g, ' ').trim();
            check(!seen.has(value), `${page.route}: same service ${field} as ${seen.get(value)}`);
            seen.set(value, page.route);
        }
    }
    report.directory = {
        original: originalServices.filter(route => linked.has(route)).length,
        guides: guides.filter(route => linked.has(route)).length,
        inspected: inspected.length,
    };
}

async function readSitemap(route, index = false) {
    const { response, body } = await get(route);
    const xml = load(body, { xmlMode: true });
    const root = index ? 'sitemapindex' : 'urlset';
    const entries = xml(`${root} > ${index ? 'sitemap' : 'url'}`);
    check(response.status === 200 && xml(root).length === 1 && entries.length > 0, `${route}: expected a nonempty HTTP 200 ${root}`);
    const urls = [];
    for (const entry of entries.toArray()) {
        const loc = xml(entry).children('loc');
        const value = loc.text().trim();
        if (loc.length !== 1 || !URL.canParse(value) || new URL(value).origin !== canonicalOrigin) {
            check(false, `${route}: invalid or noncanonical loc ${value}`);
            continue;
        }
        urls.push(value);
    }
    check(new Set(urls.map(normalizedUrl)).size === urls.length, `${route}: duplicate URLs`);
    return { status: response.status, urls };
}

async function main() {
    const results = new Map();
    // Small batches avoid flooding the local dev compiler or the public origin.
    for (let offset = 0; offset < routes.length; offset += 3) {
        await Promise.all(routes.slice(offset, offset + 3).map(async route => {
            try { results.set(route, await get(route)); }
            catch (error) { check(false, `${route}: ${error.message}`); }
        }));
    }
    for (const route of routes) if (results.has(route)) inspectHtml(route, results.get(route));
    inspectDirectory(results.get(hub));
    const home = results.has('/') ? load(results.get('/').body) : null;
    if (home) {
        check(home('title').text().includes('법무법인 마케팅'), 'Home title must target 법무법인 마케팅');
        check(home('main').text().includes('법무법인 마케팅'), 'Home original visible content must describe 법무법인 마케팅');
        report.verificationTags = {
            google: home('meta[name="google-site-verification"]').length,
            naver: home('meta[name="naver-site-verification"]').length,
        };
        check(report.verificationTags.google === 2 && report.verificationTags.naver === 2, 'Existing four search-engine verification tags must remain');
    }

    const robots = await get('/robots.txt');
    check(robots.response.status === 200, 'robots.txt must return 200');
    check(robots.body.includes(`${canonicalOrigin}/sitemap.xml`), 'robots.txt must advertise canonical sitemap');
    const googleRules = applicableRobotsRules(robots.body, 'Googlebot');
    check(!googleRules.some(rule => /^disallow:\s*\/\s*$/i.test(rule)), 'robots.txt must not disallow the whole public site');
    report.robots = { status: robots.response.status, googleRules };

    const sitemap = await readSitemap('/sitemap.xml', true);
    const pagesPath = '/sitemaps/pages.xml';
    const magazinePath = '/sitemaps/magazine.xml';
    for (const route of [pagesPath, magazinePath]) {
        check(sitemap.urls.includes(canonicalOrigin + route), `Sitemap index missing ${route}`);
    }
    // Production loc values are assertions only. Always fetch the two paths from the audited origin.
    const pages = await readSitemap(pagesPath);
    const magazine = await readSitemap(magazinePath);
    const urls = [...pages.urls, ...magazine.urls];
    const normalized = new Set(urls.map(normalizedUrl));
    check(normalized.size === urls.length, 'Sitemap must not contain duplicate URLs');
    const pageSet = new Set(pages.urls.map(normalizedUrl));
    const magazineSet = new Set(magazine.urls.map(normalizedUrl));
    for (const route of routes) {
        const isMagazine = route === '/magazine';
        check((isMagazine ? magazineSet : pageSet).has(normalizedUrl(canonicalOrigin + route)), `${isMagazine ? magazinePath : pagesPath} missing ${route}`);
    }
    const forbidden = urls.filter(value => /^\/(?:renewal|admin|portal|dashboard|api)(?:\/|$)/.test(new URL(value).pathname));
    check(forbidden.length === 0, 'Sitemap exposes demo/private routes');
    const magazineUrls = magazine.urls.filter(value => new URL(value).pathname.startsWith('/magazine/'));
    check(magazineUrls.length > 0, 'Sitemap should include published magazine articles');
    report.sitemap = {
        status: sitemap.status, indexedGroups: sitemap.urls.length,
        pages: { status: pages.status, count: pages.urls.length },
        magazine: { status: magazine.status, count: magazine.urls.length },
        totalUrls: urls.length, magazineArticles: magazineUrls.length, forbidden,
    };

    const page1 = results.has('/magazine') ? load(results.get('/magazine').body) : null;
    if (page1) {
        const firstLinks = articleLinks(page1);
        const firstPageUrls = new Set(firstLinks.map(href => normalizedUrl(canonicalOrigin + href)));
        const beyondFirstPage = magazineUrls.filter(value => !firstPageUrls.has(normalizedUrl(value)));
        report.sitemap.articlesBeyondFirstPage = beyondFirstPage.length;
        report.sitemap.olderArticleSample = beyondFirstPage.slice(-3);
        const page2Href = page1('a[href]').toArray().map(element => page1(element).attr('href')).find(href => {
            const url = new URL(href, origin);
            return url.origin === origin && url.pathname === '/magazine' && url.searchParams.get('page') === '2' && !url.searchParams.has('category');
        });
        check(firstLinks.length > 0, 'Magazine must expose article hrefs in original HTML');
        for (const href of firstLinks) check(magazineSet.has(normalizedUrl(canonicalOrigin + href)), `Magazine article missing from sitemap: ${href}`);
        const hasMore = magazineUrls.length > firstLinks.length;
        if (hasMore) {
            check(Boolean(page2Href), 'Magazine page 1 must expose a crawlable page 2 link');
            const page2 = inspectHtml('/magazine?page=2', await get('/magazine?page=2'));
            const secondLinks = articleLinks(page2);
            const olderLinks = secondLinks.filter(href => !firstLinks.includes(href));
            check(olderLinks.length > 0, 'Magazine page 2 must expose older articles, not repeat page 1');
            check(page1('title').text() !== page2('title').text(), 'Paginated magazine title must identify page 2');
            for (const href of secondLinks) check(magazineSet.has(normalizedUrl(canonicalOrigin + href)), `Magazine article missing from sitemap: ${href}`);
            report.pagination = { firstPageArticles: firstLinks.length, page2Href: page2Href || null, secondPageArticles: secondLinks.length, olderArticles: olderLinks.length };
            if (canCheckArticles) {
                for (const href of [firstLinks[0], olderLinks[0]].filter(Boolean)) {
                    const article = inspectHtml(href, await get(href));
                    check(article('.mt-article').text().trim().length > 100, `${href}: missing server-rendered article body`);
                    check(article('a[href="/lawfirm-marketing"]').length > 0, `${href}: missing service hub link`);
                    check(report.pages.at(-1).jsonLdTypes.includes('Article'), `${href}: missing Article structured data`);
                    report.articles.push(href);
                }
            }
        } else report.pagination = { firstPageArticles: firstLinks.length, allArticlesOnFirstPage: true };
    }
    if (!canCheckArticles) report.articleCheckSkipped = 'Article GET can record views. Run a local server and this command with RENEWAL_QA_READ_ONLY=1 to include article checks.';
    report.result = report.failures.length ? (audit ? 'BASELINE_FINDINGS' : 'FAIL') : 'PASS';
    console.log(JSON.stringify(report, null, 2));
    if (!audit && report.failures.length) process.exitCode = 1;
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
