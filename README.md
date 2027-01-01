# kramarker.github.io

Source for my portfolio site. It's plain static HTML, CSS and JavaScript with no build step, no framework, no trackers and no third-party requests.

- `index.html`: all content. The page is complete without JavaScript: charts fall back to data tables, and every panel stays visible.
- `js/site.js`: progressive enhancement (project map, filters, tabs, FPGA signal path, frame viewer, charts).
- `js/orderbook.js`: an illustrative order book, a small JavaScript re-implementation of lob-engine's matching rules. It is not the C++ engine.
- `fonts/`: IBM Plex Sans and Mono, self-hosted under the SIL Open Font License (`fonts/OFL-LICENSE.txt`).
- `img/frames/`: Vivado xsim simulation frames from the public Neon Invaders case study.

Every figure on the page comes from a test, benchmark or result file in the linked project repositories.
