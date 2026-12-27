import Link from "next/link";
import { ArrowUpRight, Phone } from "lucide-react";
import { CASES } from "@/data/renewal/cases";
import { COMPANY, OPERATING_ROLES, path } from "@/data/renewal/site";
import { directory, type TopicSlug } from "@/data/renewal/directory";
import { practiceNotes } from "@/data/renewal/practice-notes";
import DiagnoseForm from "./DiagnoseForm";
import s from "./practice.module.css";

type Props = { slug: TopicSlug };
export function PracticeNav({ original = false }: { original?: boolean }) {
    return <nav aria-label="이 페이지 목차" className={s.jump}>
        <div>
            <Link href={path("#practice")}>실무 안내</Link>
            <Link href={path("#checklist")}>점검표</Link>
            <Link href={path("#scope")}>{original ? "진행 순서" : "업무 예시"}</Link>
            <Link href={path("#evidence")}>운영 사례</Link>
            <Link href={path("#faq")}>FAQ</Link>
            <Link href={path("#request")}>상담 신청 <ArrowUpRight size={16} /></Link>
        </div>
    </nav>;
}

export function PracticeNote({slug}: Props) {
    const {headline, paragraphs, title, caption, checklist, after} = practiceNotes[slug];
    return <div className={s.manual}>
        <section id="practice" className={s.explanation}>
            <div><span className={s.eyebrow}>실무 안내</span><h2>{headline}</h2></div>
            <div>{paragraphs.map(p => <p key={p}>{p}</p>)}</div>
        </section>
        <section id="checklist" className={s.sheet}>
            <span className={s.eyebrow}>점검표 예시</span>
            <h2>{title}</h2><p>{caption}</p>
            <table aria-label={title}>
                <thead><tr><th scope="col">구분</th><th scope="col">확인할 상황</th><th scope="col">대응 방법</th></tr></thead>
                <tbody>{checklist.map(([area, signal, response]) => <tr key={area}>
                    <th scope="row">{area}</th><td>{signal}</td><td>{response}</td>
                </tr>)}</tbody>
            </table>
            <p className={s.after}>{after}</p>
        </section>
    </div>;
}

export function PracticeEvidence({slug}: Props) {
    const {caseId} = practiceNotes[slug];
    const study = CASES.find(c => c.id === caseId && !c.isSample);
    const isProfessional = directory.find(t => t.slug === slug)?.category === "전문직별";
    return <section className={s.evidence} id="evidence">
        {study && <div className={s.case}>
            <div>
                <span className={s.eyebrow}>공개 운영 사례 · {study.label}</span>
                <h2>{study.field}</h2>
                <p>{isProfessional ? "다른 전문직 사무소에서도 참고할 수 있도록 로펌에서 진행한 업무를 소개합니다." : "메이크디스원이 이 로펌과 함께 진행한 업무입니다."}</p>
                <Link href={path("/work")}>사례 전체 보기 <ArrowUpRight size={17}/></Link>
            </div>
            <div className={s.history}>
                <div><h3>시작할 때</h3><ul>{study.before.slice(1).map(p => <li key={p}>{p}</li>)}</ul></div>
                <div><h3>진행한 일</h3><ul>{study.strategy.map(p => <li key={p}>{p}</li>)}</ul></div>
            </div>
        </div>}
        <div className={s.roles}>
            <div><span className={s.eyebrow}>메이크디스원</span><h2>마케팅팀은 이렇게 일합니다.</h2></div>
            <div>{OPERATING_ROLES.map(item => <div key={item.en}><h3>{item.ko}</h3><p>{item.scope}</p></div>)}
            <Link href={path("/about")}>팀 소개 <ArrowUpRight size={17}/></Link></div>
        </div>
    </section>;
}

export function PracticeRequest({slug}: Props) {
    const topic = directory.find(t=>t.slug===slug)!;
    return <section className={s.request} id="request">
        <div>
            <div><span className={s.eyebrow}>마케팅 상담 신청</span><h2>{topic.name}</h2>
                <p>현재 운영 중인 채널과 가장 늘리고 싶은 업무를 알려주세요. 먼저 손볼 곳과 필요한 비용을 함께 검토합니다.</p>
                <a href={"tel:"+COMPANY.phone.replaceAll("-","")}><Phone size={17}/> {COMPANY.phone}</a>
            </div>
            <div className={s.form}>
                <DiagnoseForm key={slug} subject={topic.name}/>
                <noscript>온라인 접수는 자바스크립트가 필요합니다. 전화로도 상담하실 수 있습니다.</noscript>
            </div>
        </div>
    </section>;
}
