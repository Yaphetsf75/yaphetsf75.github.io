# Portfolio

Source for my project site: interactive demos of what I build with data and machine learning.

Everything runs in the browser with plain HTML, CSS and SVG (no build step, no dependencies), and every demo runs on **synthetic data**. No real people or personal information.

| Project | What it shows |
|---|---|
| [Field Reports](projects/field-reports/) | pandas analytics with confidence intervals, a logistic regression with a what-if predictor, NMF topic modelling, and a ground-truth test against a simulator with planted effects. |
| [Vision Galaxy](projects/vision-board/) | A life vision board as a canvas star map: exponential-decay momentum, windowed habit consistency, self-arranging layout. The built app lives in `projects/vision-board/app/` and runs with `?demo` (made-up data, saves nothing). |
| Reel Studio | In progress |

## Updating the Field Reports data

The demo numbers come from the (private) Field Reports code, using the same analysis as its dashboard:

```bash
cd field-reports
python scripts/export_web_demo.py --out demo.json --runs 40
{ echo "window.FR = "; cat demo.json; echo ";"; } > ../portfolio/projects/field-reports/demo.js
```

## Run locally

```bash
python -m http.server 8000   # then open http://localhost:8000
```
