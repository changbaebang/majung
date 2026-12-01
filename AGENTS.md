# 에이전트 작업 규칙

이 저장소는 사람이 설계와 결정을 쥐고, 코딩 에이전트가 구현한다. [ELOS](https://github.com/changbaebang/elos-rebuild)의 규칙을 이어받는다. 아래를 지킨다.

## 먼저 읽는 것

1. `docs/DESIGN.md`: 만들 것 전부. 여기에 없는 기능은 만들지 않는다.
2. `docs/DECISIONS.md`: 사람이 정한 것. 설계와 다르면 이 파일이 이긴다.
3. `docs/SYNTAX.md`: 레벨마다 열리는 Kotlin 문법과 표준 API.

## 결정

- `docs/DECISIONS.md`의 "전체 결정" 표에서 `상태`가 `정함`이 아닌 항목에 기대는 코드를 쓰지 않는다. 필요하면 멈추고 사람에게 묻는다.
- 설계에 없는 선택(이름, 모양, 라이브러리)이 필요하면 선택지와 추천을 적어 사람에게 묻는다. 사람이 고르기 전에는 진행하지 않는다.
- 사람이 따르지 않은 제안은 `docs/DECISIONS.md` 끝의 "따르지 않은 AI 제안" 표에 날짜, 제안, 이유를 적는다.

## Kotlin과 같아야 한다

- 마중이 받아들이는 코드는 진짜 Kotlin이어야 하고, 실행 결과가 Kotlin과 글자 하나까지 같아야 한다.
- Kotlin의 동작이 확실하지 않으면 기억으로 정하지 않는다. `examples/`에 예제를 더해 CI의 `kotlinc`로 확인한다.
- 레벨에 없는 문법과 API는 `src/levels.ts` 표에만 적는다. 다른 파일에 레벨 번호를 직접 쓰지 않는다.

## 코드

- 의존성을 더하지 않는다. Bun과 TypeScript, 브라우저 기본 API만 쓴다.
- 의존 방향: `lexer → parser → check → lower → codegen`, `compile`은 이들을 잇는다. 앞 단계는 뒤 단계를 import하지 않는다. `web/`은 `src/compile.ts`만 import한다.
- 모든 토큰, AST 노드, IR 노드는 원래 소스의 위치(`Span`)를 가진다. 화면이 단계 사이를 잇는 근거다.
- 오류는 `MajungError`로 던지고 단계, 위치, 오류 코드, 한국어 메시지를 담는다.

## 테스트

- `examples/`의 `// 출력:`이 실행 결과의 기준이다. 구현한 레벨까지의 예제는 `bun test`에서 마중으로 실행해 이 출력과 비교한다.
- 단계를 바꾸면 그 단계의 골든 출력이 바뀐다. 의도한 변경이면 `UPDATE_GOLDEN=1 bun test`로 다시 쓰고, 바뀐 골든 파일을 같은 커밋에 넣는다.
- 새 문법이나 새 오류를 다루면 `examples/`, `tests/golden/`, `tests/errors.test.ts` 중 맞는 곳에 예제를 먼저 더한다.

## 단계가 끝날 때

1. `bun test`가 통과한다.
2. 단계마다 PR 하나를 올리고, 사람이 머지한 뒤에 다음 단계를 시작한다.
3. 이 단계에서 테스트가 실패한 횟수와 사람이 거절한 제안을 PR 설명에 요약한다. 다시 나면 안 되는 실패는 `docs/DECISIONS.md`의 "실패와 가드레일" 표에 적을 것을 제안한다.

## 커밋

- 작고 한 가지 일만. 메시지는 `feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `chore:`로 시작하고 영어로 쓴다.
