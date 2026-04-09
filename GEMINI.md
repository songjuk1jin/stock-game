# Project Overview: 주식 투자 시뮬레이터 (Stock Market Simulator)

이 프로젝트는 초보자를 위한 주식 투자 연습용 시뮬레이터를 개발하는 것을 목표로 합니다. 사용자는 가상 자산을 활용하여 실시간 주가에 기반한 모의 투자를 경험할 수 있습니다.

- **Objective:** 가상 자산을 이용한 주식 매매 연습 및 수익률 관리 도구 제공.
- **Core Technologies:** 
  - **Frontend:** React (JavaScript/TypeScript)
  - **Backend:** Python (FastAPI)
  - **Database:** SQLite (SQLAlchemy)
  - **Stock Data:** yfinance (Yahoo Finance)
- **Project Structure:**
  - `backend/`: FastAPI 기반의 서버 및 DB 로직.
  - `frontend/`: React 기반의 클라이언트 사이드 UI.
  - `plans/`: 프로젝트 설계 및 구현 계획 문서.

## Building and Running

### Backend 설정
1. `cd backend`
2. `pip install -r requirements.txt`
3. `uvicorn main:app --reload`

### Frontend 설정
1. `cd frontend`
2. `npm install`
3. `npm start`

## Development Conventions

- **RESTful API:** 모든 백엔드 엔드포인트는 REST 원칙을 준수합니다.
- **State Management:** 리액트 훅을 활용한 상태 관리를 우선하며, 필요 시 Context API를 도입합니다.
- **Error Handling:** 주식 API 호출 실패나 잔액 부족 등 예외 상황에 대한 명확한 에러 메시지를 제공합니다.
- **Testing:** 핵심 매매 로직에 대한 단위 테스트를 포함합니다.
