"use client";

import Link from "next/link";
import { useState } from "react";
import { PLANS, path, PRIMARY_CTA } from "@/data/renewal/site";
import { STANDARD_OFFER } from "@/data/renewal/upgrade";
import s from "./guide.module.css";

export default function MonthlyEstimate() {
    const [choice, choose] = useState(0);
    const [spend, setSpend] = useState("");
    const plan = PLANS[choice];
    const rate = choice === 0 ? STANDARD_OFFER.monthlyPrice : Number(plan.price.replace(/[^0-9]/g, ""));
    const valid = /^\d{1,7}$/.test(spend);
    return <section className={s.estimate} aria-label="로펌 마케팅 비용 계산">
        <h2>한 달 예상 비용</h2>
        <div className={s.planOptions}>{PLANS.map((p, i) => <button key={p.key} type="button" aria-pressed={i === choice} onClick={() => choose(i)}>
            <b>{p.en}</b><span>{p.price}</span><small>{p.desc}</small>
        </button>)}</div>
        <div className={s.calculation}>
            <label>월 광고 매체비 <span><input type="text" inputMode="numeric" value={spend} maxLength={9} placeholder="금액 입력" aria-invalid={!!spend && !valid} onChange={e => setSpend(e.target.value.replace(/,/g, ""))}/>만원</span></label>
            <output aria-live="polite">{valid ? `월 ${(rate+Number(spend)).toLocaleString("ko-KR")}만원${plan.price.endsWith("부터") ? "부터" : ""}` : spend ? "0 이상 정수 7자리까지 입력해 주세요" : "운영비 + 매체비"}</output>
        </div>
        <p>매체비가 없으면 0을 입력하세요. 추가 제작비는 제외하며, 부가세 포함 여부는 최종 견적에서 확인합니다.</p>
        <Link href={path(`${PRIMARY_CTA.href}?plan=${plan.key}`)}>{plan.en} 상담하기 →</Link>
    </section>;
}
