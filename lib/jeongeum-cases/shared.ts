// 법률사무소 정음 공식 홈페이지(jeongeum-law) 성공사례 — 관리 화면과 서버가 함께 쓰는 정의. 2026-12-31
// 사례를 올리면 홈페이지의 첫 화면·성공사례·업무분야·상세 업무분야 페이지에 함께 나온다(links = 상세 페이지 slug).

/** 홈페이지 주소. 정식 도메인이 정해지면 Vercel 환경변수 JE_SITE_URL 로 바꾼다(서버에서만 읽힌다). */
export const JE_SITE = process.env.JE_SITE_URL || "https://jeongeum-law.vercel.app";

/** 분류(성공사례 페이지의 거르기 단추) → 업무분야 페이지 */
export const CATS: Record<string, string> = {
    "성범죄": "criminal", "음주·교통": "criminal", "폭행·상해": "criminal", "사기·재산": "criminal", "그 밖의 형사": "criminal",
    "이혼·가사": "family", "상속": "family", "민사": "civil", "행정": "administrative", "기업": "corporate", "회생·파산": "insolvency",
};
export const FIELD_NAMES: Record<string, string> = { criminal: "형사", family: "이혼 · 가사", civil: "민사", administrative: "행정", corporate: "기업법무", insolvency: "회생 · 파산" };
/** 첫 화면 숫자에 쓰는 결과 구분 */
export const STAGES: Record<string, string> = { a: "혐의없음 · 불송치", b: "기소유예", c: "무죄 · 집행유예 · 벌금", d: "이혼 · 가사 조정 · 판결", e: "그 밖의 결과" };
export const LAWYERS: Record<string, string> = { "kang-yunseok": "강윤석 대표변호사", "yu-jieun": "유지은 변호사" };

export type JeCase = {
    id: string;
    cat: string;
    title: string; // 사건
    result: string; // 결과
    stage: string;
    body: string; // 내용
    img: string; // "" | /a/case/… (처음 옮긴 것) | /m/… (관리 화면에서 올린 것)
    links: string[]; // 연결할 상세 업무분야 페이지
    lawyer: string;
    published: boolean;
    order: number; // 큰 것이 위
    checked: boolean; // 가림·공개 동의 확인
    createdAt: string;
    updatedAt: string;
};
export type JeTopic = { field: string; slug: string; name: string; kw: string; re: string };
export const LIMITS = { title: 40, result: 40, body: 500, links: 8, image: 6 * 1024 * 1024 };

/** 막는 표현: 개인정보. */
export function blockers(text: string): string[] {
    const out: string[] = [];
    if (/\d{6}\s*[-–]\s*[1-8]\d{6}/.test(text)) out.push("주민등록번호로 보이는 숫자가 있습니다.");
    if (/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/.test(text)) out.push("휴대폰 번호로 보이는 숫자가 있습니다.");
    if (/(19|20)\d{2}\s*(고단|고합|고정|노|도|드단|드합|느단|느합|너|르|므|가단|가합|가소|나|다|구단|구합|누|두|회단|개회|하단|하면|형제)\s*\d{2,}/.test(text)) out.push("사건번호가 있습니다. 당사자를 찾을 수 있으니 지워 주세요.");
    return out;
}
/** 알리는 표현: 변호사 광고 규정에서 문제 될 수 있는 말. */
export function warnings(text: string): string[] {
    const hit = text.match(/승소율|100\s*%|무조건|최고의|업계\s*1위|유일한|보장합니다|전문\s*변호사|완벽/g);
    return hit ? [`광고 규정에서 문제 될 수 있는 말: ${[...new Set(hit)].join(", ")}`] : [];
}
/** 사건 이름·결과·내용을 보고 연결할 상세 페이지를 고른다(같은 업무분야 안에서). */
export function suggestLinks(topics: JeTopic[], c: Pick<JeCase, "cat" | "title" | "result" | "body">): string[] {
    const field = CATS[c.cat];
    const main = `${c.title} ${c.result}`;
    const all = `${main} ${c.body}`;
    return topics
        .map((t) => {
            if (!t.re) return { slug: t.slug, s: 0 };
            const re = new RegExp(t.re);
            const s = (re.test(main) ? 2 : re.test(all) ? 1 : 0) * (t.field === field ? 2 : 1);
            return { slug: t.slug, s: t.field === field ? s : s === 2 ? 1 : 0 };
        })
        .filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, 5)
        .map((x) => x.slug);
}
