# Fevibond survey

[Interview routing audit](ROUTING.md) · [Published consumer form](https://vs-14.github.io/Jamshedpur-consmer-research/) · [Published retailer form](https://vs-14.github.io/Jamshedpur-consmer-research/?role=retailer)

The published links serve main. New interviews on this branch start in Hindi or English. This branch tests different questions for brand familiarity, pack recognition, use and purchase. Choose **New response** after confirmation to reuse the phone. Reloading resumes the current interview. Testing uses separate v8 drafts. Finish older interviews on their original version.

**Rehearse locally** with [consumer practice](http://localhost:8080/?test) or [retailer practice](http://localhost:8080/?role=retailer&test). Without the test parameter the form uses the configured Google endpoint, including partial answers and optional audio.

**At rollout** back up the Sheet and Apps Script. Replace the bound survey [Code.gs](Code.gs), save and deploy a new version of the existing web app at the same URL. Archive and remove the old fieldworker and deviceId columns in Consumers and Retailers if present. Keep participantId and seq first. New columns appear as used. Leave Audio and Drive in place. Existing sheets need no setup run. Separate older responses by studyVersion before comparing changed questions.

## Run and test

From the repository root, run `python -m http.server 8080` and open [localhost:8080](http://localhost:8080/).

In a second terminal, run the checks with Node.js, Python Playwright and Chromium at `/usr/bin/chromium`.

```sh
node tests/rules.js
node tests/routes.js
node tests/rows.js
python tests/journeys.py audit.html
python tests/language.py
LANGUAGE_TEST=hi python tests/journeys.py
python tests/options.py
python tests/opening.py
python tests/resume.py
```

## Research and earlier pilot

[Research plan](RESEARCH.md) · [Field checklist](PILOT.md) · [Earlier consumer pilot](https://vs-14.github.io/Jamshedpur-consmer-research/?preview=full) · [Earlier pilot guide](https://vs-14.github.io/Jamshedpur-consmer-research/paths.html)

Rebuild the guide with `python guide/build.py` after changing `survey.js`, `art.js` or `guide/template.html`. Check the earlier pilot and guide with `python tests/mobile.py` and `python tests/paths.py`.
