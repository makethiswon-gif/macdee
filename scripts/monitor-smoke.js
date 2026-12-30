// Simple smoke monitor: fetch key public URLs and fail fast on slow/broken responses.
const DEFAULT_URLS = [
  { url: "https://www.makethis1.com/", expect: /<title[^>]*>[^<]+<\/title>/i },
  { url: "https://www.makethis1.com/magazine", expect: /<title[^>]*>[^<]+<\/title>/i },
  { url: "https://www.makethis1.com/robots.txt", expect: /sitemap:/i },
  { url: "https://www.makethis1.com/sitemap.xml", expect: /<sitemapindex[\s>]/i,
    includes: ["/sitemaps/pages.xml</loc>", "/sitemaps/magazine.xml</loc>"] },
  { url: "https://www.makethis1.com/sitemaps/pages.xml", expect: /<urlset[\s>]/i, includes: ["/lawfirm-seo</loc>"] },
  { url: "https://www.makethis1.com/sitemaps/magazine.xml", expect: /<urlset[\s>]/i, includes: ["/magazine</loc>"] },
  { url: "https://www.makethis1.com/rss.xml", expect: /<rss[\s>]/i },
];

const timeoutMs = Number(process.env.SMOKE_TIMEOUT_MS || 10000);
const urls = process.env.SMOKE_URLS
  ? process.env.SMOKE_URLS.split(",").map((url) => ({ url: url.trim(), expect: /[\s\S]+/ })).filter((item) => item.url)
  : DEFAULT_URLS;

async function check({ url, expect, includes = [] }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { cache: "no-store", signal: controller.signal });
    const text = await res.text();
    const missing = includes.filter(value => !text.includes(value));
    const error = !expect.test(text) ? `expected ${expect}` : missing.length ? `missing ${missing.join(", ")}` : null;
    return { url, status: res.status, ok: res.ok && !error, bytes: text.length, error };
  } catch (err) {
    return { url, status: 0, ok: false, error: String(err) };
  } finally {
    clearTimeout(timeout);
  }
}

(async () => {
  const results = [];
  for (const item of urls) {
    const r = await check(item);
    results.push(r);
    console.log(`${r.ok ? "OK  " : "FAIL"} ${r.status} ${r.url}` + (r.bytes ? ` (${r.bytes} bytes)` : "") + (r.error ? ` (${r.error})` : ""));
  }
  const failed = results.filter(r => !r.ok);
  if (failed.length > 0) {
    console.error(`Smoke monitor: ${failed.length}/${results.length} failed`);
    process.exitCode = 2;
  } else {
    console.log(`Smoke monitor: all ${results.length} OK`);
  }
})();
