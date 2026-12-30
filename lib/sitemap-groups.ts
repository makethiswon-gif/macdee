import { guides, topicHref } from "@/data/renewal/directory";
import { createServiceClient } from "@/lib/supabase/server";
import { lawyerBlogTags, tagLawyerBlogPage } from "@/lib/lawyer-blog-cache";
import { isPublicLawyerSlug, PUBLIC_BLOG_CHANNELS } from "@/lib/public-content";
import { escapeXml, latestDate, readAllFeedRows, validDate } from "@/lib/seo-feeds";
import { DEMO_BASE, SITE_BASE, absUrl } from "@/data/renewal/site";

/**
 * 사이트맵을 묶음별로 나눈다(2026-11-12). /sitemap.xml 은 묶음 목록(sitemap index)이고 각 묶음은 /sitemaps/<이름>.xml.
 * 변호사 블로그는 변호사마다 한 묶음(blog-<slug>) — 서치콘솔 '페이지' 보고서에서 사이트맵별로 걸러
 * 누구 글이 색인되고 누구 글이 막혔는지 바로 본다.
 */
export type SitemapGroup = Map<string, string | undefined>; // 주소 → 마지막 수정일

const NAME_RE = /^(pages|magazine|blog-[a-z0-9-]+)$/;
export const isSitemapGroupName = (name: string) => NAME_RE.test(name);

function blogQuery(supabase: ReturnType<typeof createServiceClient>) {
    return supabase.from("contents")
        .select("id, slug, updated_at, created_at, lawyer_id, lawyers!inner(slug)")
        .eq("status", "published").in("channel", [...PUBLIC_BLOG_CHANNELS]);
}

function publicSlug(post: { lawyers: unknown }) {
    const slug = (post.lawyers as { slug: string } | null)?.slug;
    return isPublicLawyerSlug(slug) ? slug : undefined;
}

async function readBlogPosts(slug?: string) {
    const supabase = createServiceClient();
    const posts = await readAllFeedRows((from, to) => {
        const query = blogQuery(supabase);
        // Group names are lowercase. NAME_RE excludes ILIKE wildcards.
        if (slug) query.ilike("lawyers.slug", slug);
        return query.order("id").range(from, to);
    });
    return posts.flatMap((post) => {
        const lawyerSlug = publicSlug(post);
        return lawyerSlug ? [{ ...post, lawyerSlug }] : [];
    });
}
type BlogPosts = Awaited<ReturnType<typeof readBlogPosts>>;

function add(entries: SitemapGroup, url: string, modified?: string | null) {
    entries.set(url, latestDate([entries.get(url), modified]));
}

// pages.xml only needs the newest public creation and edit dates. Skip hidden
// lawyers in batches until we find the first public row in each sort order.
async function readBlogHubDates() {
    const supabase = createServiceClient();
    async function newest(column: "created_at" | "updated_at") {
        let from = 0;
        while (true) {
            const { data, error } = await blogQuery(supabase)
                .order(column, { ascending: false, nullsFirst: false }).order("id")
                .range(from, from + 24);
            if (error || !data) throw new Error("Blog hub date query failed");
            if (!data.length) return [];
            const first = data.find(publicSlug);
            if (first) return [first[column]];
            from += data.length;
        }
    }
    return (await Promise.all([newest("created_at"), newest("updated_at")])).flat();
}

function pageGroup(blogDates: (string | null)[]): SitemapGroup {
    const pages: SitemapGroup = new Map();
    // Static pages have no maintained publication date. Omit lastmod rather than
    // claiming that a client blog update or sitemap request changed every service.
    add(pages, SITE_BASE);
    add(pages, `${SITE_BASE}/about`);
    if (DEMO_BASE === "") {
        for (const page of [
            "/lawfirm-marketing", "/naver-ads", "/lawfirm-seo", "/geo",
            "/lawfirm-blog", "/lawfirm-website", "/conversion", "/work",
            "/contact", "/consult", "/upgrade",
        ]) add(pages, absUrl(page));
        for (const topic of guides) add(pages, absUrl(topicHref(topic)));
    } else {
        add(pages, `${SITE_BASE}/makethisone`);
    }

    // 변호사 블로그 목록(/blog, 2026-10-08) — 공개 블로그 글이 있을 때만. 날짜는 가장 최근 블로그 글.
    if (blogDates.length) add(pages, `${SITE_BASE}/blog`, latestDate(blogDates));
    return pages;
}

function blogGroups(posts: BlogPosts): Map<string, SitemapGroup> {
    const groups = new Map<string, SitemapGroup>();
    for (const post of posts) {
        const name = `blog-${post.lawyerSlug.toLowerCase()}`;
        if (!isSitemapGroupName(name)) continue;
        let group = groups.get(name);
        if (!group) groups.set(name, group = new Map());
        const blogUrl = `${SITE_BASE}/blog/${encodeURIComponent(post.lawyerSlug)}`;
        const modified = latestDate([post.updated_at, post.created_at]);
        add(group, blogUrl, modified);
        add(group, `${blogUrl}/${encodeURIComponent(post.slug || post.id)}`, modified);
    }
    return groups;
}

async function loadMagazineGroup(): Promise<SitemapGroup> {
    const supabase = createServiceClient();
    const magazines = await readAllFeedRows((from, to) => supabase.from("magazines")
        .select("slug, published_at")
        .eq("status", "published").not("slug", "is", null)
        .order("id").range(from, to));
    const group: SitemapGroup = new Map();
    // Magazine reads increment view_count, whose trigger also touches updated_at.
    // Only published_at is a trustworthy public content date in the current schema.
    add(group, `${SITE_BASE}/magazine`, latestDate(magazines.map(m => m.published_at)));
    for (const article of magazines) {
        if (!article.slug) continue;
        add(group, `${SITE_BASE}/magazine/${encodeURIComponent(article.slug)}`, article.published_at);
    }
    return group;
}

/** Only the index and cache warmer need every group. */
export async function loadSitemapGroups(): Promise<Map<string, SitemapGroup>> {
    const [posts, magazine] = await Promise.all([readBlogPosts(), loadMagazineGroup()]);
    const groups = blogGroups(posts);
    groups.set("pages", pageGroup(posts.flatMap(post => [post.updated_at, post.created_at])));
    groups.set("magazine", magazine);
    return groups;
}

export async function loadSitemapGroup(name: string): Promise<SitemapGroup | undefined> {
    if (!isSitemapGroupName(name)) return;
    if (name === "magazine") return loadMagazineGroup();
    if (name === "pages") return pageGroup(await readBlogHubDates());

    const slug = name.slice("blog-".length);
    if (!isPublicLawyerSlug(slug)) return;
    const posts = await readBlogPosts(slug);
    // Writers know the lawyer ID, even after a slug change or deletion.
    // A cached 404 has no ID yet. The hub tag expires it on the first publication.
    const ids = [...new Set(posts.map(post => post.lawyer_id))];
    const tags = ids.flatMap(id => [lawyerBlogTags.list(id), lawyerBlogTags.lawyer(id)]);
    await tagLawyerBlogPage(...(tags.length ? tags : [lawyerBlogTags.hub]));
    return blogGroups(posts).get(name);
}

export const sitemapGroupUrl = (name: string) => `${SITE_BASE}/sitemaps/${name}.xml`;

/** 묶음 목록(sitemap index). 각 묶음의 날짜는 그 안의 가장 최근 수정일. */
export function sitemapIndexXml(groups: Map<string, SitemapGroup>): string {
    const names = [...groups.keys()].sort((a, b) => (a === "pages" ? -1 : b === "pages" ? 1 : a.localeCompare(b)));
    const items = names.map((name) => {
        // The pages group also contains static routes with no lastmod.
        // A blog timestamp cannot represent changes to that entire sitemap.
        const date = name === "pages" ? undefined : validDate(latestDate([...groups.get(name)!.values()]));
        return `  <sitemap><loc>${escapeXml(sitemapGroupUrl(name))}</loc>${date ? `<lastmod>${date}</lastmod>` : ""}</sitemap>`;
    }).join("\n");
    return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</sitemapindex>`;
}

export function urlsetXml(entries: SitemapGroup): string {
    // Fail visibly instead of returning an invalid/truncated discovery document.
    if (entries.size > 50_000) throw new Error("Sitemap group too large");
    const urls = [...entries].map(([url, modified]) => {
        const date = validDate(modified);
        return `  <url><loc>${escapeXml(url)}</loc>${date ? `<lastmod>${date}</lastmod>` : ""}</url>`;
    }).join("\n");
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;
    if (Buffer.byteLength(xml, "utf8") > 50 * 1024 * 1024) throw new Error("Sitemap group too large");
    return xml;
}

export const SITEMAP_HEADERS = {
    "Content-Type": "application/xml; charset=utf-8",
    // Let Next ISR and its invalidation tags own freshness, without a second stale CDN copy.
    "Cache-Control": "public, max-age=0, must-revalidate",
};
