# TradePath

Live site: **https://designsingh.github.io/tradepath/**

This public repository holds only the built static site, served from the `gh-pages` branch. The private source lives in [`designsingh/tradepath-mobile`](https://github.com/designsingh/tradepath-mobile).

Rebuild from that repo with:

```bash
SITE_ORIGIN=https://designsingh.github.io BASE_PATH=/tradepath python3 scripts/pages_build.py
```

Then copy `_site/` (including `.nojekyll`) onto this repo's `gh-pages` branch and push. GitHub Pages is set to serve `gh-pages` from the branch root.
