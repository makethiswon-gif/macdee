# 블로그 체크 PC 작업기

`makethis1.com/blogcheck` 의 네이버 조회를 모두 맡는다. 실제로 도는 사본은 `C:\클로드\blogcheck-worker\`(start.cmd 로 켬).
고치면 `worker.mjs` 를 그 폴더로 복사하고 작업기를 다시 켠다.

- 네이버 통합검색은 한 번에 하나, 25~45초 간격, 하루 400번. 403·429 가 오면 3시간부터 두 배씩 쉰다. 간격을 줄이거나 막힌 것을 돌아가지 말 것(대표 지시 2026-12-25).
- 맥디 `.env.local` 의 Supabase·Gemini 키를 읽는다. 추가 키는 작업기 폴더의 `.env`:
  `SEARCHAD_CUSTOMER_ID` `SEARCHAD_API_KEY` `SEARCHAD_SECRET_KEY`(검색량), `OPENAPI_CLIENT_ID` `OPENAPI_CLIENT_SECRET`(정확한 문서 수·쇼핑 상품 수).
- 기록: `state.json`(노출 이력·방문자 누적, 지우지 말 것), `worker.log`.
