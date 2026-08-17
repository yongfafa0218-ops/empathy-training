# 마음잇기 — 공감 훈련 웹앱

상황 속 **감정 → 욕구**를 연결하고, 완성된 공감 문장을 따라 읽는 정적 웹앱입니다. 서버나 AI API 없이 HTML·CSS·Vanilla JavaScript만으로 동작합니다.

## 포함된 기능

- 연령대 3개 묶음 선택: `10대` / `20–30대` / `40대 이상`
- 첨부 데이터 **827개 전체 연동**
  - 10대 116개
  - 20–30대 230개
  - 40대 이상 481개
- 문제를 무작위 순서로 노출하고, 한 바퀴 전에는 같은 문제를 반복하지 않음
- 감정 선택 → 공감 문장 생성 → 1.5초 후 따라 읽기 버튼 표시
- 욕구 선택 → 심화 공감 문장 생성 → 2초 후 완료 버튼 표시
- 선택한 감정·욕구 형광펜 하이라이트 및 자연스러운 한국어 조사 처리
- 토스트, 완료 배지, 단계 진행 표시, 종료 요약
- 모바일·태블릿·iframe 반응형 UI
- 키보드 포커스, ARIA, 모션 줄이기 설정 등 접근성 대응
- 외부 폰트·라이브러리·네트워크 요청 없음

## 폴더 구조

```text
empathy-training-app/
├── index.html                 # 화면 구조
├── styles.css                 # 반응형 스타일과 애니메이션
├── app.js                     # 상태, 문장 템플릿, 게임 로직
├── netlify.toml               # Netlify 정적 배포 설정
├── assets/
│   └── mampulgo-logo.png      # 시작 화면에 표시되는 맘풀고 로고
└── data/
    ├── problems.json          # 앱에서 실제 사용하는 전체 데이터 827개
    └── problems.sample.json   # 편집 참고용 예시 데이터 3개
```

## 로컬 실행

JSON을 `fetch()`하므로 `index.html`을 파일로 직접 열기보다 간단한 로컬 서버를 사용하세요.

```bash
cd empathy-training-app
python3 -m http.server 8080
```

브라우저에서 `http://localhost:8080`을 엽니다. 서버 없이 파일을 직접 열면 앱에 내장된 예비 문제 3개로 작동합니다.

## 데이터 추가·교체

`data/problems.json`은 **JSON 배열**입니다. 항목 구조는 아래와 같습니다.

```json
{
  "id": "10대-001",
  "ageGroup": "10대",
  "situation": "상황 설명...",
  "emotions": ["감정 1", "감정 2", "감정 3", "감정 4"],
  "needs": ["욕구 1", "욕구 2", "욕구 3", "욕구 4"]
}
```

### 필드 규칙

| 필드 | 형식 | 설명 |
|---|---|---|
| `id` | 문자열 또는 숫자 | 문제를 구분할 고유값 |
| `ageGroup` | 문자열 | `10대`, `20대`, `30대`, `40대`, `50대`, `60대`, `70대` 중 하나 |
| `situation` | 문자열 | 사용자에게 보여줄 상황 |
| `emotions` | 문자열 배열 | 감정 선택지. 4개, 5개 등 개수는 자유 |
| `needs` | 문자열 배열 | 욕구 선택지. 4개, 5개 등 개수는 자유 |

앱은 기존 PRD의 `age_group` 키도 호환하지만, 새 데이터에는 `ageGroup` 사용을 권장합니다. `emotions`와 `needs`는 배열 길이에 맞춰 버튼이 자동 생성됩니다.

JSON 문법 검사는 다음 명령으로 할 수 있습니다.

```bash
python3 -m json.tool data/problems.json > /dev/null && echo "JSON 정상"
```

## Netlify 배포

### 가장 간단한 방법

1. [Netlify](https://www.netlify.com/)에 로그인합니다.
2. **Add new site → Deploy manually**을 선택합니다.
3. `empathy-training-app` 폴더 전체를 드래그해 업로드합니다.
4. 발급된 `https://...netlify.app` 주소로 접속합니다.

Git 저장소를 연결하는 경우 빌드 명령은 필요 없고, Publish directory는 `.`입니다. `netlify.toml`에 이 설정이 들어 있습니다.

## 워드프레스 iframe 삽입

워드프레스의 **사용자 정의 HTML** 블록에 아래 코드를 넣고 `src`를 실제 Netlify 주소로 바꾸세요.

```html
<iframe
  id="empathy-training-app"
  src="https://YOUR-SITE.netlify.app/"
  title="마음잇기 공감 훈련"
  loading="lazy"
  style="display:block;width:100%;height:1100px;border:0;border-radius:24px;"
  allow="clipboard-read; clipboard-write"
></iframe>

<script>
  window.addEventListener('message', function (event) {
    if (event.data && event.data.type === 'empathy-training:resize') {
      var frame = document.getElementById('empathy-training-app');
      if (frame) frame.style.height = Math.max(700, event.data.height) + 'px';
    }
  });
</script>
```

워드프레스 보안 설정이 `<script>`를 제거한다면 iframe만 사용해도 됩니다. 이때 내부 스크롤이 필요 없도록 `height`를 약 `1600px` 이상으로 두거나, 사이트 레이아웃에 맞게 조정하세요.

> 운영 환경에서는 `message` 이벤트의 `event.origin`이 실제 Netlify 도메인인지 확인하는 조건을 추가하면 더 안전합니다.

## 주요 수정 위치

- 앱 이름·화면 문구: `index.html`
- 색상·여백·애니메이션: `styles.css` 상단의 `:root`
- 감정·욕구 문장 템플릿: `app.js`의 `emotionTemplates()`, `needTemplates()`
- 노출 지연 시간: `app.js`의 `1500`, `2000` 밀리초
- 문제 데이터: `data/problems.json`

## 참고

이 앱은 공감 표현을 연습하기 위한 교육 도구이며, 전문적인 심리 상담이나 진단을 대신하지 않습니다.
