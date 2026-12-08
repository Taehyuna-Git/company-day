# 모아왓데이 개발·검사 도구 연결

갱신: 2026-11-06. 이 문서는 로컬 작업 결과다. 운영 배포나 운영 DB 변경을 의미하지 않는다.

## 현재 구성

- Playwright 1.65.0, axe-core Playwright 4.14.0, Lighthouse 13.6.0, Playwright MCP 0.0.84를 개발 의존성으로 추가했다. Lighthouse 때문에 Node 22.19 이상이 필요하다.
- 브라우저 테스트는 로컬 Cloudflare 미리보기 4189 포트만 사용한다. 320/390/768/1280px에서 검색·빈 결과·기업 상세·로그인 대화상자를 확인한다. 실제 인증이나 발송은 확인하지 않는다.
- 접근성 검사는 홈과 삼성전자 상세에서 WCAG 자동 검사 결과를 실패로 보고한다. 2026-11-06 현재 기존 텍스트 대비 및 상세 페이지 링크 구분 문제가 발견되어 이 검사는 실패한다. 자동 검사는 수동 검증을 대체하지 않는다.
- Lighthouse는 임시 로컬 미리보기만 검사하고 `.quality-reports/lighthouse.html`을 생성한다. 성능 점수는 환경마다 바뀐다.
- Gitleaks 8.30.1 Windows 실행 파일은 공식 배포 해시를 확인했다. `.tools`는 Git에 포함되지 않으므로 다른 환경에서는 별도 설치 또는 `GITLEAKS_BIN` 지정이 필요하다. 기존 31개 커밋에서 발견된 공개용 Supabase 키 두 건만 정확한 커밋·파일·행 지문으로 `.gitleaksignore`에 기록했다. 실제 비밀 키는 예외 처리하지 않는다.
- Impeccable 4.8.0 스킬을 프로젝트 `.agents/skills/impeccable`에 설치했다. 엔진 0.1.18은 해시 검증 후 설치했지만 바이너리는 Git에 포함되지 않는다. 자동 훅과 live 모드는 활성화하지 않았다. 새 Codex 세션에서 프로젝트를 열어야 스킬을 발견할 수 있다.
- Figma 계정 연결은 확인했으나 사용자가 기존 디자인 파일이 없다고 답했다. 파일 연결이나 새 파일 생성은 하지 않았다.

## 실행

프로젝트 루트에서 빌드 후 실행한다. 로컬 미리보기의 4189 포트가 사용 중이면 브라우저 테스트는 중단된다.

```text
npm run build:cloudflare
npm run test:browser
npm run test:accessibility
npm run audit:lighthouse
npm run check:browser-mcp
npm run scan:secrets
npm run scan:secrets:worktree
```

현재 PC에서 시스템 npm을 찾을 수 없다면 `docs/PROJECT.md`에 적힌 작업 공간의 npm CLI를 사용하거나, `node node_modules/@playwright/test/cli.js test tests/browser/site.spec.mjs`처럼 Node로 직접 실행할 수 있다. `scan:secrets`는 Git 이력을 검사하고, `scan:secrets:worktree`는 스테이징·미스테이징 변경과 Git이 무시하지 않는 새 파일을 검사한다. 무시된 파일과 심볼릭 링크는 검사 대상이 아니다.

## 연결 및 배포 상태

- `.codex/config.toml`에 독립 Chrome 프로필을 사용하는 브라우저 MCP와 프로젝트 범위·읽기 전용 Supabase MCP를 준비했다. 브라우저 MCP는 직접 시작 및 도구 목록 확인에 성공했다. 프로젝트 전용 MCP 설정이 이 세션에서 로드됐는지는 확인하지 못했다. 별도로 Supabase 앱은 인증되어 `company-day` 프로젝트 메타데이터 조회가 성공했다. 앱의 권한이 프로젝트 전용 MCP와 같다고 가정하지 않는다. 운영 정보는 필요한 것만 조회한다.
- GitHub Dependabot과 Playwright/Lighthouse/axe/Gitleaks 워크플로 파일을 추가했다. 이 파일은 로컬 변경으로, GitHub에 반영·실행되거나 GitHub 내장 보안 기능이 활성화된 것은 아니다. 접근성 검사에서 현재 실패가 예상된다. Gitleaks Action은 자동 PR 댓글과 결과 아티팩트 업로드를 끈다. 조직 저장소라면 별도 라이선스 조건을 확인한다.
- Cloudflare 공식 MCP를 Codex 전역 설정에 등록했고 사용자 OAuth 인증이 성공했다. 이 채팅에서 MCP 도구가 활성화되는지와 계정 리소스 접근은 아직 확인하지 못했다. `wrangler.cloudflare.json`의 Workers 관측 설정은 dry-run을 통과했으나 운영 배포 전이다. 로그·요금 확인도 필요하다.
- Supabase 운영 마이그레이션·RLS 상태, 실제 계정별 격리와 로그인 후 알림 기능은 확인하지 않았다. 운영 데이터나 인증 정보는 테스트에 사용하지 않았다.

## 검증 결과

- Cloudflare 빌드, TypeScript 검사, portable·Cloudflare·개인정보 테스트, Playwright 브라우저 8개 테스트 통과.
- axe 접근성 검사 2개 실패: 홈 글자 대비, 상세 글자 대비 및 링크 구분. 소스 수정은 하지 않았다.
- Lighthouse 로컬 보고서 생성 성공. 로컬 단일 측정: 성능 66, 접근성 95, 권장사항 96, SEO 100.
- npm audit 결과 취약점 0건. GitHub의 깨끗한 설치와 같은 `npm ci --dry-run`도 통과하도록 선택적 의존성 잠금 누락을 수정했다. Gitleaks 이력 31개 커밋 및 변경 파일 검사는 확인한 공개 키 예외 적용 후 0건.
- Playwright MCP 도구 목록 조회, Supabase 앱의 프로젝트 조회, Cloudflare MCP OAuth 로그인 성공. GitHub Actions, Cloudflare MCP 실제 리소스 조회와 운영 로그 활성화는 미검증.
