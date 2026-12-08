# 한국어 문구 윤문 — 이어가기

2026-11-06 파일 확인: 진단까지 완료. 소스 적용 전.

## 요청
사용자가 https://github.com/epoko77-ai/im-not-ai 설치 및 사이트 전반의 AI처럼 보이는 한국어 수정 요청. 기업 정보와 기능·법적 조건은 유지하고 표현만 개선한다.

## 스킬과 실행 환경
- 설치된 스킬: `C:/Users/wjdxo/.codex/skills/humanize-korean/SKILL.md`. 재개 시 읽고 해당 절차 적용.
- Windows ZIP 설치에서 references 링크가 텍스트로 풀렸으므로 원본 install.sh의 copy 방식대로 실제 references와 runtime scripts 9개를 복사해 보완.
- Python: 작업 공간 `work/python-3.13.9/python.exe` (공식 Python 휴대용 배포).
- Python의 script import 경로 예시:
```powershell
& ./work/python-3.13.9/python.exe -c "import sys,runpy;sys.path.insert(0,'C:/Users/wjdxo/.codex/skills/humanize-korean/scripts');runpy.run_path('C:/Users/wjdxo/.codex/skills/humanize-korean/scripts/prepare_monolith_input.py',run_name='__main__')" --run-dir <RUN_DIR> --genre essay
```

## 중간 산출물 (작업 공간 기준)
- RUN_DIR: `_workspace/2026-11-04-001-9dfc`
- `inventory.json`: 580개 문구, 원본 파일 및 offsets. 소스 변경 여부를 대조한 뒤 사용.
- `01_input.txt`, `01_input_with_metrics.txt`, `00_metrics.json`, **`02_diagnosis.md` 존재**.
- risk low/3. 16,851자라 route_hint=heavy. 실제 장르는 UI 문구 모음, essay는 도구 실행 키.
- `work/extract-ui-copy.cjs`: 원문 추출기. 다시 실행하면 새 run 생성하므로 기존 run 우선.
- `work/apply-ui-copy.cjs`: final.md의 ID를 대조해 edits.json 생성. `--apply`는 실제 소스 수정 및 백업. 아직 실행하지 않음. 적용 전 diff와 구문·문자열 종류 검토 필요.
- `work/copy-run-path.txt`: 위 run의 절대경로.

## 다음 순서
1. 진단 내용과 소스 현재 상태 확인. 주요 후보는 연결어미 뒤 쉼표, 같은 안내 안의 어미 혼용, ‘연결·만남·인연’ 같은 추상 홍보 표현이다.
2. 스킬대로 진단 결합 + `--chunk`, manifest 읽기, 윤문 역할 실행.
3. 재조립 → verify_gates → finalizer → verify_gates. 원문 보존 및 summary 규약 준수.
4. 통과 결과의 변경 항목을 소스 문맥과 대조. `[숫자]` ID 및 항목 경계 유지. 동적 문자열 조각, 분기값/키는 함부로 바꾸지 않는다.
5. 소스 적용 및 빌드/타입 검사. 320·390·768·1280px 줄바꿈·넘침 확인. 변경 전후 예시와 검증 결과 기록.
6. STATE.md 갱신. 배포 여부는 별도 구분.

진단 에이전트의 과거 세션은 재사용을 전제하지 않는다. 저장된 파일이 인수인계 기준이다.
