# Fevibond survey

[Consumer survey](https://vs-14.github.io/Jamshedpur-consmer-research/) · [Retailer interview](https://vs-14.github.io/Jamshedpur-consmer-research/?role=retailer)

This English survey explores how people in Jamshedpur choose and use glue. It asks about brand recall before showing logos, then covers shoe repair, scrapbooking, willingness to pay for 50 ml and three priorities for an ideal glue.

The retailer interview covers demand, stockouts and the last customer visit.

**Live collection.** Both links send partial and complete answers to the configured Apps Script. Use [consumer practice](https://vs-14.github.io/Jamshedpur-consmer-research/?test) or [retailer practice](https://vs-14.github.io/Jamshedpur-consmer-research/?role=retailer&test) to rehearse without sending answers. The earlier pilot is also offline.

Consumers should open the link on their own phone and return in the same browser. Drafts stay in browser storage. A confirmed response blocks another submission in that browser profile. Private windows, clearing site data and different browsers can defeat this check. Retailers have a separate **New response** action after confirmation. Games send no play data.

[Code.gs](Code.gs) mirrors the supplied bound script. GitHub Pages deploys the frontend only. Keep the existing Apps Script deployment and the Consumers and Retailers headers. A browser’s completion flag is independent of deleting rows in Sheets.

## Run and test

From the repository root, run `python -m http.server 8080` and open [localhost:8080](http://localhost:8080/).

In a second terminal, run the checks with Node.js, Python Playwright and Chromium at `/usr/bin/chromium`.

```sh
node tests/rules.js
python tests/opening.py
python tests/resume.py
```

## Research and earlier pilot

[Research plan](RESEARCH.md) · [Field checklist](PILOT.md) · [Earlier consumer pilot](https://vs-14.github.io/Jamshedpur-consmer-research/?preview=full) · [Earlier pilot guide](https://vs-14.github.io/Jamshedpur-consmer-research/paths.html)

Rebuild the guide with `python guide/build.py` after changing `survey.js`, `art.js` or `guide/template.html`. Check the earlier pilot and guide with `python tests/mobile.py` and `python tests/paths.py`.
