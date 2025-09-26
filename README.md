# Mobile Test Runner (Express + EJS + Appium + MySQL)

단일 **Express 서버** 안에서 모바일 앱(안드로이드/iOS)을 자동 탐색(크롤링)하고,
MySQL에 결과를 적재하여 **EJS 리포트**로 보여주는 프로젝트입니다.
All-in-one 구조이므로 별도의 리포트 서버를 띄울 필요가 없습니다.

## ✨ 기능
- Appium + WebdriverIO **탐색형 크롤러**
- 위험 단어(삭제/결제/탈퇴 등) 필터링으로 중요한 버튼 회피
- 권한 팝업 자동 허용
- 스크린샷/응답시간/결과를 DB 저장
- **웹 리포트(EJS)**: 실행 목록, 상세 타임라인, 이슈(Logcat) 보기
- 업로드한 APK/IPA 파일로 테스트 시작 (서버에서 보관)

## 📦 준비물
- Node.js 18+ / Java 11+
- (Android) Android SDK/ADB, 에뮬레이터 또는 실기기
- (iOS) Xcode + 시뮬레이터/실기기(옵션)
- MySQL 8.x

## 🚀 설치
```bash
npm i
# (처음 1회) Appium 드라이버 설치
npm run appium:drivers:android
# iOS 필요 시
npm run appium:drivers:ios
```

## 🗄️ 데이터베이스
```bash
# MySQL에 스키마 적용
mysql -u <user> -p -h <host> < schema.sql
```

`.env`를 생성:
```bash
cp .env.example .env
# 내용(포트, DB, 기본 디바이스, 크롤러 옵션) 수정
```

## ▶️ 실행
```bash
npm start
# http://localhost:3000 접속
```

### 새 테스트 실행
1. 상단 메뉴 `New Run` 클릭
2. 플랫폼/디바이스/동작 수 등 옵션을 선택하고 APK(또는 iOS 빌드) 업로드
3. 실행 생성 후 **상세 페이지에서 상태 확인**(수동 새로고침)

> Appium 서버는 내부적으로 같은 Node 프로세스에서 **자식 프로세스**로 기동하며,
> 테스트 종료 시 자동 종료됩니다.

## 📊 리포트
- `/runs` : 실행 목록
- `/runs/:id` : 단일 실행 상세(요약/타임라인/이슈/스크린샷)

## 🧱 주의/한계
- 실결제/회원탈퇴 등 **파괴적 작업**은 위험 단어 필터로 1차 방지하지만,
  테스트 전용 계정/샌드박스를 권장합니다.
- 하이브리드 앱(WebView)은 별도 컨텍스트 전환이 필요할 수 있습니다.
- iOS는 권한/서명 이슈가 있을 수 있으므로 시뮬레이터 우선 권장.

## 🔧 문제 해결
- Appium이 뜨지 않으면: `npm run appium:drivers:android` 재실행, ANDROID_HOME/adb 확인
- 디바이스 연결: `adb devices`로 인식 확인, iOS는 `xcrun simctl list`
- 포트 충돌: `.env`의 PORT, 내부 Appium 포트는 자동 대체(4723→4725)

---

© 2025 Mobile Test Runner
