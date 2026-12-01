# hobby-programmer-5000.github.io

[English](README.md)

**HobbyProgrammer5000**(다른 이름 MemeMemeMeme, [@meme_n_chaos](https://x.com/meme_n_chaos))의 랜딩 페이지입니다.
누구인지, 무엇을 만들었는지 보여 주고, 나중에는 `/tools/` 아래에 작은 웹 도구 플레이그라운드가 생깁니다.

주소: **https://hobby-programmer-5000.github.io**

## 구성

```
index.html                 페이지 (소개, 프로젝트, 아티클, 플레이그라운드)
articles/index.html        아티클 전체 목록 (실시간 검색 · 태그 필터)
articles/posts/<slug>/     저장소 커밋형 아티클 원본 (meta.json, ko.md, en.md, assets/)
assets/style.css           스타일: 밝은/어두운 테마, 프로필 사진에서 뽑은 색
assets/articles.css        아티클 목록·본문 전용 스타일 (다크/라이트 대응)
assets/app.js              한/영 전환, 테마 전환, 저장소·아티클·플레이그라운드 목록
assets/articles-ui.js      아티클 검색·태그 필터, 읽기 진행률, 차트 확대, 한/영 전환
data/repos.json            공개 저장소 스냅숏 (워크플로가 갱신)
data/articles.json         작성자 발행 아티클 목록 (워크플로가 갱신)
scripts/fetch-repos.mjs    GitHub API로 data/repos.json을 만듦
scripts/build-articles.mjs 아티클 정적 페이지(/articles/<slug>/)와 data/articles.json 생성
.github/workflows/pages.yml  push, 작성자 Issue 편집, 하루 한 번 자동 배포
REFERENCES.md              참고한 사이트와 디자인 문서
CREDITS.md                 사용한 폰트, 아이콘, 데이터와 라이선스
```

프레임워크와 빌드 단계가 없는 정적 파일입니다.

## 로컬에서 보기

```bash
node scripts/fetch-repos.mjs
node scripts/build-articles.mjs --offline
python -m http.server 8765
```

그다음 http://127.0.0.1:8765 를 엽니다. API 호출 제한에 걸리면 `GITHUB_TOKEN`을 먼저 설정합니다.

## 아티클 (계정 권한 발행)

아티클은 `hobby-programmer-5000` 본인 계정 권한으로만 발행할 수 있는 두 경로를 지원합니다.

1. **저장소 커밋형 (`articles/posts/<slug>/`)** — 차트·PDF 등 첨부 자산이 많은 장문 글용 (`meta.json`, `ko.md`, 선택 `en.md`, `assets/`).
2. **GitHub Issue 발행 (`article` 라벨)** — 이 저장소에서 본인 계정(`OWNER`)으로 `article` 라벨을 붙여 Issue를 작성·수정하면 `.github/workflows/pages.yml`이 자동 실행되어 `/articles/<slug>/` 페이지로 올라갑니다. 제3자가 연 Issue는 자동 무시됩니다. 선택적으로 본문 상단 프런트매터(`slug`, `title_en`, `summary`, `summary_en`, `tags`, `date`)와 `<!-- en -->` 구분자를 쓸 수 있습니다.

## 저장소 목록 갱신

워크플로가 배포할 때마다, 그리고 하루 한 번 `scripts/fetch-repos.mjs`를 실행합니다.
직접 만든 저장소만 보여 줍니다. 포크, 비공개, 보관된 저장소는 뺍니다.
API 호출이 실패하면 커밋된 `data/repos.json`을 그대로 올립니다.

## 플레이그라운드

플레이그라운드 칸은 별도 [tools](https://github.com/hobby-programmer-5000/tools) 리포가 올리는
[`/tools/tools.json`](https://hobby-programmer-5000.github.io/tools/tools.json)에서 도구 목록을 읽어 보여 줍니다.
그 파일을 불러오지 못하면 "준비 중" 칸을 대신 보여 줍니다.

## 크레딧과 참고 자료

사용한 폰트·아이콘·데이터는 [CREDITS.md](CREDITS.md), 참고한 사이트와 디자인 가이드라인은 [REFERENCES.md](REFERENCES.md)에 있습니다.

## 라이선스

코드는 [MIT 라이선스](LICENSE)입니다.
프로필 사진, 닉네임, 소개 글은 제 아이덴티티라서 여기에 포함되지 않습니다.
폰트·아이콘·데이터는 각자의 라이선스를 따르며 [CREDITS.md](CREDITS.md)에 적어 두었습니다.
