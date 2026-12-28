# Fevibond survey

[Open the consumer prototype](https://vs-14.github.io/Jamshedpur-consmer-research/) · [Retailer interview](https://vs-14.github.io/Jamshedpur-consmer-research/?role=retailer)

This English survey explores how people in Jamshedpur choose and use glue. It asks about brand recall before showing logos, then covers shoe repair, scrapbooking, willingness to pay for 50 ml and three priorities for an ideal glue.

The retailer interview covers demand, stockouts and the last customer visit.

**Preview only.** Consumer answers disappear on refresh. Retailer answers stay in the browser until you select **New response**. The games collect no data. Before fieldwork, use a neutral URL to avoid prompting brand recall and verify consent and response storage.

## Run and test

From the repository root, run `python -m http.server 8080` and open [localhost:8080](http://localhost:8080/).

In a second terminal, run the checks with Node.js, Python Playwright and Chromium at `/usr/bin/chromium`.

```sh
node tests/rules.js
python tests/opening.py
```

## Research and earlier pilot

[Research plan](RESEARCH.md) · [Field checklist](PILOT.md) · [Earlier consumer pilot](https://vs-14.github.io/Jamshedpur-consmer-research/?preview=full) · [Earlier pilot guide](https://vs-14.github.io/Jamshedpur-consmer-research/paths.html)

Rebuild the guide with `python guide/build.py` after changing `survey.js`, `art.js` or `guide/template.html`. Check the earlier pilot and guide with `python tests/mobile.py` and `python tests/paths.py`.
