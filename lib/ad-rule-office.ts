// 변호사 광고에 관한 규정 제9조①(2027-02-17 시행): 법무법인·법률사무소는 '전문'과 이와 비슷한 '전담'·'특화'를 표시할 수 없다.
// 새 글에서 사무소·로펌·센터·팀에 붙은 '전담'·'특화'만 찾는다(2027-01-01 대표 지시). '전문'은 쓰는 쪽에서 따로 본다.
// 변호사 개인의 '전담', 법원·경찰 같은 기관의 '전담', "양육을 전담했다"는 걸지 않는다.

/** 원고 지시문에 그대로 넣는 한 줄. */
export const OFFICE_SPECIALTY_RULE =
    `로펌·법무법인·법률사무소·센터·팀에 "전담", "특화"를 붙이지 않습니다("이혼 특화 로펌", "의료 전담 센터", "저희 사무소는 상속 사건을 전담합니다" 모두 금지). "○○ 사건을 주로 다루는"처럼 씁니다. 회생전담법원·전담조사관 같은 기관 이름과 "양육을 전담했다"는 그대로 씁니다.`;

const WORD = /전담|특화/g;
/** 그 자체로 법률사무소를 뜻하는 말. */
const FIRM = "(?:로펌|법무법인|법률\\s*사무소|사무소|법률\\s*센터)";
/** 기관에도 쓰는 말 — 앞뒤에 기관 이름이 있으면 사무소로 보지 않는다. */
const UNIT = "(?:센터|조직|(?<!법무\\s?)팀|체계|시스템)";
const INSTITUTION = /경찰|검찰|법원|재판부|교육청|교육지원청|학교|시청|구청|군청|공단|보건소|지자체|정부|노동청|(?:노동|복지|법무|교육|가족|안전)부|치매|해바라기|병동|동물병원/;
/** '전담' 바로 뒤에 오면 기관·직책 이름인 말. */
const PUBLIC_DUTY = /^\s*(?:법원|재판부|재판|판사|검사|검찰|경찰|수사|조사관|기구|기관|의료기관|병원|공무원|부서|인력|교사|교원|사회복지사|상담원)/;
/** 집안일·돌봄을 맡았다는 뜻의 '전담', 공익 법률구조를 맡은 이력. */
const HOUSEWORK = /(?:법률구조|피해자)\s*$|(?:양육|육아|가사(?!\s*(?:사건|소송|분쟁))|살림|집안일|돌봄|간병|간호|부양|생활비|생계|경제|자녀|아이|내조)[^.]{0,14}$/;
const LAWYER_AFTER = /^(?:하는|한|해\s*온|된|되어\s*있는)?\s*(?:[가-힣]{1,6}\s+)?변호사(?!\s*팀)/;
// '전담'·'특화' 뒤로 조사·어미 없이 이어지다가 사무소를 뜻하는 말에 닿는 꼴("특화된 전담 센터", "지역 특화 가사·이혼 전문 로펌").
const LINK = "(?:된|되어\\s*있는|하는|한|해\\s*온)?\\s*(?:(?!변호사)[가-힣A-Za-z·∙,()&]*[^\\s은는이가을를의에과와로고며서도만.]\\s+){0,4}[가-힣·]*";
const NEXT_FIRM = new RegExp(`^${LINK}${FIRM}`);
const NEXT_UNIT = new RegExp(`^${LINK}${UNIT}`);
const FIRM_BEFORE = new RegExp(`${FIRM}(?!\\s*(?:\\([^)]*\\)\\s*)?출신)|전문\\s*센터|저희`);

/** 사무소에 붙은 '전담'·'특화'가 든 문장들. 없으면 빈 배열. */
export function officeSpecialtyClaims(text: string): string[] {
    const found: string[] = [];
    for (const raw of text.split(/[\n.!?]/)) {
        const line = raw.replace(/\*\*|==|[|#`]/g, " ").replace(/\s+/g, " ").trim();
        for (const m of line.matchAll(WORD)) {
            const before = line.slice(0, m.index), after = line.slice(m.index + m[0].length);
            const other = m[0] === "전담" && (PUBLIC_DUTY.test(after) || HOUSEWORK.test(before));
            if (NEXT_FIRM.test(after) || (!other && ((NEXT_UNIT.test(after) && !INSTITUTION.test(line)) || firmIsSubject(before, after)))) { found.push(line); break; }
        }
    }
    return found;
}

/** "저희 사무소는 상속 사건을 전담합니다"처럼 앞에 나온 사무소가 주어인가. 변호사가 주어면 개인 이야기다. */
function firmIsSubject(before: string, after: string): boolean {
    if (LAWYER_AFTER.test(after)) return false;
    return FIRM_BEFORE.test(before) && !/변호사(?:\s*\([^)]*\))?\s?(?:로서|는|은|가|이|로)(?![가-힣])/.test(before);
}
