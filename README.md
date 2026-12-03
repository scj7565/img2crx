# img2crx

**▶ 바로 사용하기: https://scj7565.github.io/img2crx/**

![img2crx로 만든 테마를 Edge에 적용한 화면. 탭부터 새 탭까지 은하수 사진이 이어진다.](assets/screenshot.jpg)

<sub>예시 사진: akbarnemati, [Pixabay](https://pixabay.com/ko/photos/%EC%B2%9C%EB%AC%B8%ED%95%99-%EC%B2%9C%EC%B2%B4-%EC%82%AC%EC%A7%84-%EC%9D%80%ED%95%98%EC%88%98-%EB%B3%84-10412513/)</sub>

이미지 한 장으로 탭, 주소창, 북마크바, 새 탭 배경이 이어지는 크롬/Edge 테마를 만드는 웹 페이지입니다.
설치할 것이 없고, 이미지는 브라우저 안에서만 처리됩니다.

**Windows의 크롬과 Edge**를 기준으로 맞췄습니다. Mac, Linux, 다른 크로미움 브라우저는 확인하지 않았습니다.

## 사용 방법

1. 테마를 쓸 브라우저로 페이지를 열고, 쓸 모니터에서 창을 최대화합니다 (확대/축소 100%).
2. 이미지를 고르고 위치와 확대를 조절합니다.
3. ZIP을 내려받아 압축을 풉니다.
4. `chrome://extensions` (Edge는 `edge://extensions`) 에서 개발자 모드를 켜고, 압축을 푼 폴더를 끌어다 놓습니다.

압축을 푼 폴더를 지우거나 옮기면 테마가 풀릴 수 있습니다.

## 알려진 한계

- 최대화한 창 기준입니다. 창 모드에서는 경계가 어긋날 수 있습니다.
- 크기나 배율이 다른 모니터에서는 경계가 어긋날 수 있습니다.
- 배율이 100%보다 큰 화면에서는 그림이 확대돼 흐릴 수 있습니다.
- Edge는 적용 직후 새 탭 그림이 어긋나 보일 수 있습니다. 창을 줄였다가 다시 최대화해 보세요.

## 개발

빌드 과정 없이 `docs/index.html` 을 브라우저로 열면 됩니다.

- `docs/index.html`: 화면과 감지
- `docs/theme.js`: 이미지 자르기, manifest, ZIP 생성

GitHub Pages는 저장소의 **Settings → Pages** 에서 `main` 브랜치의 `/docs` 폴더를 지정합니다.
