# Portfolio

Source for my project site: interactive demos of what I build with data and machine learning.

Everything runs in the browser with plain HTML, CSS and SVG (no build step, no dependencies), and every demo runs on **synthetic data**. No real people or personal information.

| Project | What it shows |
|---|---|
| [Field Reports](projects/field-reports/) | pandas analytics with confidence intervals, a logistic regression with a what-if predictor, NMF topic modelling, and a ground-truth test against a simulator with planted effects. Code: [Yaphetsf75/field-reports](https://github.com/Yaphetsf75/field-reports) |
| Vision Board | In progress |
| Reel Studio | In progress |

## Updating the Field Reports data

The demo numbers come from the Field Reports repo, using the same code as its dashboard:

```bash
cd field-reports
python scripts/export_web_demo.py --out demo.json --runs 40
{ echo "window.FR = "; cat demo.json; echo ";"; } > ../portfolio/projects/field-reports/demo.js
```

## Run locally

```bash
python -m http.server 8000   # then open http://localhost:8000
```
