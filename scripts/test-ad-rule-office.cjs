/* 사무소에 붙은 '전담·특화' 판별(lib/ad-rule-office). 실행: node scripts/test-ad-rule-office.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const Module = require('node:module');
Module._extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, file);
const { officeSpecialtyClaims } = require('../lib/ad-rule-office.ts');

const blocked = [
    '이혼 특화 로펌을 찾고 있다면', '의료 전담 센터를 운영합니다', '저희 사무소는 상속 사건을 전담합니다',
    '법무법인 율빛 부동산민사형사전담센터', '지역 특화 가사·이혼 전문 로펌을 운영하며', '의료 분야에 특화된 전담 센터를 통해',
    '유지은 변호사는 상속 분쟁에 특화된 법률사무소를 운영하며', '소속 로펌의 전 구성원이 이혼·가사 사건만을 전담합니다',
    '가사 사건 전담 법무법인에서의 실무 경험', '| **강점** | 의료행정법 특화 센터 운영 |', '각 분야의 전담팀을 꾸려 운영하고 있습니다',
];
const allowed = [
    '서울회생법원과 수원회생법원 같은 회생전담법원에 신청합니다', '전담조사관이 학교를 찾아 사안을 조사합니다', '경찰은 여성청소년 전담팀에서 조사합니다',
    '아내가 양육을 전담했다면 기여도가 높게 인정됩니다', '저희가 보기에 가사와 육아를 전담한 배우자도 재산분할을 받습니다', '법원은 전담재판부를 둡니다',
    '이지은 변호사는 이혼 사건을 전담합니다', '법무법인 그날의 이지은 변호사는 이혼 사건에 특화된 경험이 있습니다', '대구여성의전화 성폭력피해자 법률구조 전담 변호사',
    '국내 대형로펌 출신으로 피해자 법률구조 전담 활동을 했습니다', '고용노동부는 직장 내 괴롭힘 전담팀을 운영합니다', '채권자는 전담 법무팀을 통해 소송합니다',
    '동물병원 안에 특화 센터를 따로 열 수 있을까요', '사무소마다 상담 방식이 다릅니다',
];
for (const s of blocked) assert.equal(officeSpecialtyClaims(s).length, 1, `막아야 함: ${s}`);
for (const s of allowed) assert.deepEqual(officeSpecialtyClaims(s), [], `통과해야 함: ${s}`);
assert.equal(officeSpecialtyClaims([...blocked, ...allowed].join('\n')).length, blocked.length, '문장마다 따로 본다');
console.log('test-ad-rule-office: 모두 통과');
