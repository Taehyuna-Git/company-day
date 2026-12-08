# 모아왓데이 — 프로젝트 안내

## 위치
- 프로젝트 루트: `C:/Users/wjdxo/Documents/Codex/2026-11-04/new-chat-2/outputs/company-day-project`
- 작업 공간: `C:/Users/wjdxo/Documents/Codex/2026-11-04/new-chat-2`
- GitHub: https://github.com/Taehyuna-Git/company-day
- 운영: https://company-day-kr.taehyuna-github.workers.dev/
- 미리보기: http://127.0.0.1:4180/ — 서버를 실행한 PC 전용. 실행 중인지 재확인.
- 원본 백업: `F:/Codex_Projects_Backup_2026-11-04/Documents-Codex/2026-09-07/sns-sns-samsung-sdi-tkatjd-2/work/company-day-pages`

## 실행 (프로젝트 루트에서)
```powershell
node cloudflare/build.mjs
node cloudflare/preview.mjs
node node_modules/typescript/bin/tsc --noEmit
node portable/test.mjs
node cloudflare/test.mjs
```
미리보기는 생성된 dist 파일을 제공하므로 수정 뒤 재빌드/새로고침이 필요하다. 샌드박스에서 실행한 서버에 브라우저가 연결하지 못하면 허용된 권한으로 실행한다.
기존 Node는 사용 가능. 시스템 npm이 없을 때는 작업 공간의 `work/package/bin/npm-cli.js`를 Node로 실행한다.

## 코드 지도
- `app/explorer.tsx`: 홈 검색, 헤더, 로그인 다이얼로그.
- `app/design-motion.tsx`: 로고·연감 제호, 기념일 미리보기, 그래프·통계.
- `app/globals.css`: 전체 스타일. 기본 스타일. 최종 연감 테마는 뒤에 로드되는 `app/yearbook.css`에 있다.
- `app/companies/[id]/detail.tsx`: 기업 상세.
- `app/anniversaries/`: 기념일 목록·저장한 기업 일정.
- `app/email-account.tsx`, `app/follows.tsx`, `app/mail-delivery.tsx`, `app/news-delivery.tsx`: 계정·관심 기업·알림 UI.
- `lib/companies.ts` 및 JSON: 기업 데이터/검색/기념일 기준.
- `components/charts/`: Bklit 공식 소스. 라이선스 동봉.
- `cloudflare/`, `portable/`: 동일 React 소스로 정적 페이지/Worker 빌드·검증.
- `supabase/`: 함수와 마이그레이션. 운영 적용 여부는 별도 확인.
- `app/site-policies.tsx`: 정책·푸터. 문구 개선 시 사실·의무·선택 조건 보존.

디자인 검토 자료와 Figma 연결은 `docs/tasks/yearbook-design.md`에 있다.

## 상태 보존
백업 복구본에는 개인정보/메일/DB 관련 미커밋 변경이 있었다. 디자인 변경과 섞여 있으므로 전체 diff를 검토하지 않고 일괄 배포하지 않는다. 비밀키·토큰은 인수인계 문서에 복사하지 않는다.
작업 원칙은 AGENTS.md, 최신 진행은 STATE.md, 상세 중간 산출물은 작업별 문서로 연결한다.
