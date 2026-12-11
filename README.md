# Still Cloud

English | [한국어](README.ko.md)

2026-2 Digital Design Studio / Interior Architecture & Built Environment, Yonsei University / 2021153024 실내건축학과 임준섭

A cloud-shaped gallery whose shape and place do not change. One ground-floor gallery used in four ways: exhibition, pop-up store, talks and small performances, everyday rest space.

Web page: https://jsl312.github.io/still-cloud/

## Files

```
still-cloud/
├─ README.md
├─ README.ko.md                                Korean README
├─ docs/                                       Scroll web page (GitHub Pages)
│  ├─ index.html
│  ├─ js/
│  ├─ film/
│  └─ img/
└─ Blender/
   └─ Cloud_Gallery_v65_Blender_Exterior.blend Render model, materials, lighting, cameras (Blender 5.2)
```

The Revit model `Cloud_Gallery_v71_Browser_Tidy.rvt` (445 MB, Revit 2027) is attached to [Releases](https://github.com/jsl312/still-cloud/releases) because of GitHub's file size limit.

## How to open

| File | Program | Notes |
|---|---|---|
| `…v71….rvt` (Releases) | Revit 2027 | View name prefixes in the Project Browser: `도면_` (drawings), `컨셉_` (concept), `상세_` (details), `일람표_` (schedules), `작업_` (working) |
| `Blender/…v65….blend` | Blender 5.2 | Textures and HDRI packed in the file. Render engine: Cycles |
| `docs/index.html` | Chrome, Edge (latest) | Use the link above, or download and double-click. Needs WebGL2. First load takes a few seconds. English by default; `EN` / `KO` at the top right switches language (saved in the browser; `?lang=ko` at the end of the address also works) |

## Revit model (v71)

| Item | Value |
|---|---|
| Cloud envelope | 256 ETFE membrane pieces (32 lobes × 8 pieces), 32 steel tube rings |
| Central arch | 238 GRG panels, 15 mm thick. 3 legs, one column per leg |
| Pavilion | 64 shell panels |
| Levels | Ground floor ±0.000, rooftop +9.276 m, top of cloud +21.0 m |
| Spiral stair | 56 steps, 4 landings |
| Documents | 23 sheets, 8 schedules (plans, elevations, sections, concept, details) |
| Warnings | 209 (same before and after cleanup) |

## Web page structure

| File | Content | Language |
|---|---|---|
| `index.html` | Scene order, text (English and Korean), styles | HTML, CSS |
| `js/lang.js` | English / Korean switch | JavaScript |
| `js/app.js` | Scroll timeline, walkthrough frame playback, labels, height readout | JavaScript |
| `js/stage.js` | Real-time 3D model view, no libraries | JavaScript, WebGL2 |
| `js/sky.js` | Opening cloud scene | JavaScript, WebGL shaders |
| `js/model.js` | 3D model data (296,769 vertices) | Exported with Blender Python |
| `js/cams.js` | Walkthrough camera path, 416 frames | Exported with Blender Python |
| `film/` | 416 walkthrough frames (WebP, packed into 23 files) | |
| `img/` | 54 renders, line drawings, drawings and diagrams (WebP) | |

Scene order: clouds → exterior → approach, gallery, spiral stair, rooftop → composition → cloud envelope → central arch → section → program → circulation → four uses → day and night → 10-year record → materials → line drawings → drawings → notes

## Process

| Stage | Tools | Versions | Work |
|---|---|---|---|
| Form, renders | Blender 5.2, Python | v01–v18, v65 | Form, materials, real scale. Renders and walkthrough frames. 3D model export for the web |
| BIM | Revit 2027, pyRevit (IronPython) | v19–v71 | DirectShapes turned into BIM elements. Cloud, arch and pavilion panels. Sheets and schedules |
| Web | HTML, CSS, JavaScript, WebGL2 | | Blender output bundled into one static folder by a PowerShell build |
| Video | Remotion, React, TypeScript | | Frame-by-frame capture of the web page scroll, then edited (not in this repository) |

- Every Revit change was run by script, saved to a new folder per version and reopened to check. Earlier version files were left unchanged
- Blender v65 was matched to the Revit model by comparing surface points (about 98% match by surface area)

## Credits

- Oak texture, HDRI, some props: Poly Haven (CC0)
- People in the four-uses images: Renderpeople, Microsoft Rocketbox. Used in rendered images only; no 3D files included
