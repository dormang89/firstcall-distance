# 첫콜부정합 직선거리 5km 소명 확인

개통 매장(A)과 첫콜 위치(B)의 **WGS84 타원체 직선거리(Vincenty inverse)** 를 계산해
첫콜 직선거리 5km 소명 가능 여부를 판정하는 업무용 단일 HTML 웹 앱입니다.

- 배포 주소: https://dormang89.github.io/firstcall-distance/
- 카카오 콘솔에 등록할 JavaScript SDK 도메인: `https://dormang89.github.io`
- 카카오 JavaScript 키는 브라우저 `localStorage`에만 저장됩니다. (코드·저장소에 키 없음)

## 기능
- 카카오 JavaScript 키 설정 바(마스킹 토글·저장·삭제, 도메인 1클릭 복사, 초보자용 오류 안내)
- 주소 검색: `geocoder.addressSearch` 우선(상세 동·호수 제거 재시도 포함) → 실패 시 `places.keywordSearch` 자동 폴백
- A ↔ B 주소 바꾸기 버튼
- 동 단위 주소 자동 감지 + ‘동까지만 입력(중심 추정)’ 체크박스 → `※ 동 중심 기준 추정` 배지·주의 안내
- Vincenty inverse(WGS84) 실측 거리 + 소수 1자리 반올림 거리 동시 표시
- 판정(실측 m 기준): ≤5,000m 소명 가능 / 5,000~5,100m 경계 초과 / >5,100m 소명 불가
- 4.95~5.0km 경계 구간 재확인 권장 안내
- 카카오맵(A 파란 핀, B 빨간 핀, 직선, 반경 5km 원, 자동 범위 맞춤) · 키 없으면 SVG 도식 지도
- 결과 카드 PNG(1200×700, 순수 canvas — CORS 없음) / JPG 저장, 규칙 파일명
  - `{YYYYMMDD}_{B주소약칭}_{소수점2자리거리}km_{이내|경계초과|초과}.png`
- 지도 포함 인쇄용 `@media print` 화면, 소명 문구 복사
- 최근 확인 내역(localStorage, 최대 20건) 다시 불러오기·전체 삭제
- 키 없이 바로 체험 가능한 데모 2종
