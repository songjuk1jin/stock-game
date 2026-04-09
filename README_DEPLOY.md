# 🚀 주식 시뮬레이터 1분 배포 가이드 (Vercel)

이 가이드는 현재 프로젝트를 Vercel에 배포하여 URL 주소로 접속할 수 있게 만드는 방법을 설명합니다.

## 1. GitHub에 코드 올리기
1. [GitHub](https://github.com/)에서 새 리포지토리를 만듭니다. (예: `stock-sim`)
2. 터미널(12주 폴더)에서 다음을 입력합니다.
   ```powershell
   git init
   git add .
   git commit -m "Ready to deploy"
   git remote add origin 본인의_리포지토리_주소
   git push -u origin main
   ```

## 2. Vercel에서 사이트 만들기
1. [Vercel](https://vercel.com/)에 접속하여 GitHub로 로그인합니다.
2. **`Add New` > `Project`**를 누르고 방금 만든 GitHub 리포지토리를 **`Import`** 합니다.
3. **중요 설정:**
   - **Root Directory:** `Edit`을 눌러 `frontend` 폴더를 선택합니다.
   - **Environment Variables (환경 변수):** 배포된 **백엔드 서버 주소**가 있다면 여기에 등록합니다.
     - Name: `REACT_APP_API_URL`
     - Value: `https://본인의-백엔드-주소.render.com` (백엔드 배포 전이라면 일단 비워두세요.)
4. **`Deploy`** 버튼을 누르면 끝!

## 3. 백엔드(서버) 배포 (Render.com 권장)
프론트엔드만 배포하면 화면은 뜨지만 데이터가 나오지 않습니다. 백엔드 서버도 배포해야 합니다.
1. [Render.com](https://render.com/) 접속 및 로그인.
2. **`New` > `Web Service`** 클릭 후 GitHub 리포지토리 선택.
3. 설정:
   - **Root Directory:** `backend`
   - **Start Command:** `python -m uvicorn main:app --host 0.0.0.0 --port $PORT`
4. 배포 후 상단에 뜨는 `https://...onrender.com` 주소를 복사하여, 위 **Vercel 설정(2-3번)**의 환경 변수에 넣어주면 모든 기능이 작동합니다.

---
**💡 팁:** 백엔드 배포가 어렵다면, 일단 프론트엔드만 올려보고 화면이 잘 나오는지 확인해 보세요!
