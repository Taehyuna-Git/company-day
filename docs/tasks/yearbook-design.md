# 기업 연감 디자인

2026-11-14. 홈의 첫 작업은 회사 검색, 상세의 첫 작업은 대표이사와 연락처 조회다. 모바일에서는 검색과 실제 기업 목록이 일정보다 먼저 나온다. 날짜가 같으면 일정표에 날짜를 한 번만 표시한다. 흰 바탕, 차콜 활자, 코발트 일정표와 주황 삽화를 사용한다. 초록·파스텔 테마는 사용하지 않는다.

## 자료와 프로젝트 구성

- [네이버 unslop 소개](https://blog.naver.com/mr_choo/224469596897). [Damir Sokolovsky의 unslop](https://github.com/heydamir/unslop) 97daa3eb, CC BY 4.0. 원본 스킬·라이선스·저작자 정보를 `.agents/skills/unslop`에 설치했다.
- [화면 효과 가이드](https://hani.nioh.cloud/guides/claude-code-site-effects). Three.js 0.187.0의 직교 투영으로 건물 입면을 계산했다. `npm run design:cover`로 원본 SVG를 재생성한다. 모바일에서 GPU나 외부 이미지 서버를 사용하지 않는다.
- [Astryx 안내](https://fourth-driver-e23.notion.site/Astryx-3-4160c289c3f58198a531f42e4abc8e96), [Meta 공식 저장소](https://github.com/meta/astryx). React 19에서 neutral 테마, SegmentedControl, Badge, Kbd, Button 사용. 검색창 단축키는 Ctrl/Cmd+K. 부품 조회는 `npm run design:docs -- SegmentedControl`. portable 빌드도 배포 CSS와 라이선스를 포함한다.
- [Nutlope/Hallmark](https://github.com/Nutlope/hallmark) 2.0.0, 04977e15. 프로젝트의 `.agents/skills/hallmark`에 설치했다. 미리보기 실행 후 `node .agents/skills/hallmark/scripts/sloplint.mjs app/yearbook.css --scope app --genre editorial --render --url http://127.0.0.1:4180`으로 재검사한다.
- [편집용 Figma](https://www.figma.com/design/98kqwZEsuGOcK8WDUrqhPI). 홈·상세 첫 화면의 1280px / 390px 레이아웃, 한글 텍스트, 건축 삽화 벡터, 공통 심볼. 웹 구현과 자동 양방향 동기화되지는 않는다.

## 디자인 검토

[디자이너들의 실제 피드백](https://www.reddit.com/r/webdesign/comments/1xsqm9l/are_there_any_dead_giveaways_of_an_ai_designed/)과 [Impeccable 시각 사례](https://impeccable.style/slop/)에서 공통된 지적은 반복 카드, 정보를 더하지 않는 문구, 실제 제품을 밀어내는 장식이었다. 이 피드백은 대표성 있는 사용자 조사 결과가 아니다. 첫 시안에서 큰 건축 그림을 제호 옆으로 축소하고, 홍보 문구와 반복 숫자 카드를 정리했다. 독립 화면 검토에서 신고한 연락처 라벨·달력 설명의 한글 줄바꿈도 보완했다.

## 검증

- 기업 2,652곳, 경로 2,659개 빌드. 개편 전후 동일 기업별 기본 정보·연락처·기념일·채용·공시 등 45,361개 정의목록 행의 HTML 값과 링크가 일치했다. 실시간 뉴스는 대조 집계에서 제외했다.
- 320 / 390 / 768 / 1280px에서 홈, 삼성전자, 긴 이름 기업, 달력의 가로 넘침 검증. 검색·빈 결과·로그인창·상세와 홈/상세 axe 자동 검사 10건 통과. 시장 선택, 전체 복구, 검색 결과 더 보기와 키보드 단축키도 확인했다.
- Windows 실행 환경이 기존 테스트 파일을 심볼릭 링크로 인식해 발견하지 못했다. 작업 폴더에 동일 명세를 일반 파일로 복사하고 모듈 경로와 미리보기 포트만 지정해 실행했다.
- Hallmark가 최종 홈 URL과 app/yearbook.css에서 FAIL / REFLEX / WARN 모두 0건을 보고했다. 유형별 검사 결과이며 사용자 선호도 점수가 아니다.
- 운영 배포와 실제 계정 로그인 이후의 저장·알림 발송은 이번 검증 범위 밖이다.
