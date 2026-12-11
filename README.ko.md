# Still Cloud

[English](README.md) | 한국어

2026-2 Digital Design Studio / Interior Architecture & Built Environment, Yonsei University / 2021153024 실내건축학과 임준섭

모양과 자리가 변하지 않는 구름 모양 갤러리. 1층 갤러리 한 곳을 전시, 팝업스토어, 작은 강연·공연, 평소 쉼터의 네 가지 용도로 사용.

웹 페이지: https://jsl312.github.io/still-cloud/

## 파일

```
still-cloud/
├─ README.md
├─ docs/                                       스크롤로 보는 웹 페이지 (GitHub Pages)
│  ├─ index.html
│  ├─ js/
│  ├─ film/
│  └─ img/
└─ Blender/
   └─ Cloud_Gallery_v65_Blender_Exterior.blend 렌더용 모델, 재질, 조명, 카메라 (Blender 5.2)
```

Revit 모델 `Cloud_Gallery_v71_Browser_Tidy.rvt` (445 MB, Revit 2027)는 GitHub 파일 크기 한도 때문에 [Releases](https://github.com/jsl312/still-cloud/releases)에 첨부.

## 여는 방법

| 파일 | 프로그램 | 비고 |
|---|---|---|
| `…v71….rvt` (Releases) | Revit 2027 | 프로젝트 탐색기의 뷰 이름: `도면_`, `컨셉_`, `상세_`, `일람표_`, `작업_` |
| `Blender/…v65….blend` | Blender 5.2 | 텍스처와 HDRI는 파일 안에 포함. 렌더 엔진 Cycles |
| `docs/index.html` | Chrome, Edge (최신) | 위 링크 또는 내려받아 더블클릭. WebGL2 필요. 첫 로딩 몇 초. 기본 언어 영어, 오른쪽 위 `EN` / `KO`로 전환 (선택은 브라우저에 저장, 주소 끝 `?lang=ko`로도 가능) |

## Revit 모델 (v71)

| 항목 | 내용 |
|---|---|
| 구름 외피 | ETFE 막 조각 256장 (마디 32 × 조각 8), 강관 링 32개 |
| 중앙 아치 | GRG 패널 238장, 두께 15 mm. 다리 3개, 다리마다 기둥 1개 |
| 파빌리온 | 셸 패널 64장 |
| 높이 | 1층 바닥 ±0.000, 루프탑 +9.276 m, 구름 최상부 +21.0 m |
| 나선계단 | 56단, 참 4곳 |
| 도면 | 시트 23장, 일람표 8개 (평면, 입면, 단면, 컨셉, 상세) |
| 경고 | 209 (정리 전후 같음) |

## 웹 페이지 구조

| 파일 | 내용 | 언어 |
|---|---|---|
| `index.html` | 장면 순서, 글(영어·한국어), 스타일 | HTML, CSS |
| `js/lang.js` | 영어·한국어 전환 | JavaScript |
| `js/app.js` | 스크롤 타임라인, 걷는 장면 프레임 재생, 라벨, 높이 표시 | JavaScript |
| `js/stage.js` | 실시간 3D 모델 화면, 라이브러리 없음 | JavaScript, WebGL2 |
| `js/sky.js` | 첫 장면 구름 | JavaScript, WebGL 셰이더 |
| `js/model.js` | 3D 모델 데이터 (정점 296,769개) | Blender Python으로 추출 |
| `js/cams.js` | 걷는 장면 카메라 경로 416프레임 | Blender Python으로 추출 |
| `film/` | 걷는 장면 프레임 416장 (WebP, 23개 파일로 묶음) | |
| `img/` | 렌더, 라인 드로잉, 도면, 다이어그램 54장 (WebP) | |

장면 순서: 구름 → 외관 → 진입로·갤러리·나선계단·루프탑 → 전체 구성 → 구름 외피 → 중앙 아치 → 단면 → 프로그램 → 동선 → 네 가지 용도 → 주간·야간 → 10년 기록 → 재질 → 라인 드로잉 → 도면 → 참고 사항

## 작업 과정

| 단계 | 도구 | 버전 | 내용 |
|---|---|---|---|
| 형태, 렌더 | Blender 5.2, Python | v01–v18, v65 | 형태, 재질, 실제 축척. 렌더와 걷는 장면 프레임. 웹용 3D 모델 추출 |
| BIM | Revit 2027, pyRevit (IronPython) | v19–v71 | DirectShape를 BIM 요소로 바꿈. 구름·아치·파빌리온 패널. 도면 시트, 일람표 |
| 웹 | HTML, CSS, JavaScript, WebGL2 | | Blender 결과를 PowerShell 빌드로 한 폴더의 정적 페이지로 묶음 |
| 영상 | Remotion, React, TypeScript | | 웹 페이지 스크롤을 프레임 단위로 녹화해 편집 (이 저장소에는 없음) |

- Revit 변경은 모두 스크립트로 실행하고, 버전마다 새 폴더에 저장한 뒤 다시 열어 확인. 이전 버전 파일은 그대로 둠
- Blender v65는 Revit 모델과 표면 점을 대조해 외형을 맞춤 (표면적 기준 약 98% 일치)

## 출처

- 오크 텍스처, HDRI, 일부 소품: Poly Haven (CC0)
- 네 가지 용도 이미지의 사람: Renderpeople, Microsoft Rocketbox. 렌더 이미지로만 사용, 3D 파일은 포함하지 않음
