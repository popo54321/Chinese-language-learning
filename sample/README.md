# The sample app

A tap-through sample to judge the look, not the finished app. Open `index.html` through a web server, because it loads `audio.json` beside it.

- `audio.json` holds 166 recordings, one for each word and phrase. A computer voice made them: [Kokoro 82M v1.1 zh](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh), Apache 2.0 licence, mostly voice zf_017.
- To check the sample after a change, run `node tools/check-sample.js` (needs Playwright).
