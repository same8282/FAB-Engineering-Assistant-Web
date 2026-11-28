# FAB Engineering Assistant — 독립형 웹 1단계

## 목표
- Streamlit을 사용하지 않는 독립형 웹 프론트엔드 + Python API 구조
- 디자인: 화이트 + 네이비 포인트
- 메뉴: 왼쪽 사이드바
- 공개 체험: 로그인 없이 접근하는 것을 목표로 하되, 사용자별 데이터 격리·만료 정책은 후속 단계에서 서버 DB와 함께 완성
- 기존 계산 기준과 단위: CMM, CMH, m³/s, m/s, mm, Pa, kW 유지

## 기술 구성
- `frontend/`: Next.js App Router + TypeScript + Tailwind CSS
- `backend/`: FastAPI + Pydantic
- 계산 엔진: `backend/app/services/calculations.py`
- 기존 Streamlit 원본은 `legacy_reference/`에 참고용으로 보관

## 현재 1단계에 구현된 것
- 독립형 웹 프론트엔드 기본 레이아웃과 왼쪽 사이드바
- 대시보드, 프로젝트, 설비, 설계 모듈의 초기 화면
- FastAPI 헬스체크와 기존 핵심 계산식 API
- 풍량 집계, 공조/배기 설계 풍량, 덕트 규격, 압력손실 계산 로직
- 계산식의 단위와 기본 산식은 제공된 기존 `app.py`를 기준으로 옮김

## 아직 구현/검증이 필요한 것
이 패키지는 독립형 웹으로 전환하는 **1단계 기반 프로젝트**이며, 기존 Streamlit 앱의 모든 CRUD 화면·엑셀/PDF 보고서·네트워크 편집·설계 기준 관리가 완전히 이전된 최종본은 아닙니다.
- PostgreSQL 실제 연결 및 방문자별 데이터 격리
- 프로젝트/설비 CRUD API 및 화면 연결
- 덕트 네트워크 편집 UI
- Excel/PDF 보고서 생성 API
- 기존 앱 전체 계산 결과와의 회귀 테스트
- 배포 및 보안/부하 테스트

기존 계산식을 임의로 단순화하거나 계산 기준을 새로 정하지 않았습니다. 화면에 추가되는 기능은 기존 앱의 실제 산식·입력 범위를 확인한 뒤 이전합니다.

## 실행 방법 (Windows)

### 1) 백엔드 실행
Python 3.11 이상 권장. 터미널에서:
```powershell
cd backend
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
API 문서: http://127.0.0.1:8000/docs

### 2) 프론트엔드 실행
Node.js 20 이상 설치 후 새 터미널에서:
```powershell
cd frontend
npm install
npm run dev
```
브라우저: http://localhost:3000

프론트엔드는 `NEXT_PUBLIC_API_URL` 환경변수가 없으면 `http://127.0.0.1:8000`을 사용합니다.

## GitHub 업로드
압축을 푼 폴더 안의 `frontend`, `backend`, `docs`, `README_시작하기.md` 등을 저장소 최상위에 업로드합니다.
`legacy_reference`는 기존 코드 비교용이며, 공개 저장소로 바꿀 경우 내부 정보가 포함되어 있지 않은지 먼저 검토하세요.

## 공개 체험 운영 주의
현재 1단계는 로컬 개발용 기반입니다. 공개 인터넷에 바로 배포하지 마세요.
실제 공개 전에는 서버 측 방문자 세션 생성/검증, 데이터 격리, 요청 제한, 입력 검증, CORS 제한, DB 백업 및 자동 만료를 적용해야 합니다.
회사명·현장명·실제 프로젝트 자료 등 기밀정보는 체험판에 입력하지 않도록 안내해야 합니다.
