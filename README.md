# 👨‍💻 Raj Kishan Prasad - Personal Portfolio

Welcome to the repository for my personal portfolio website. This site serves as a digital resume and a showcase of my projects, experience, and skills as a Senior Software Engineer.

🔗 **Live Site:** [kishanraj427.github.io](https://kishanraj427.github.io)

## 🚀 About the Project

The site is hand-built, with no framework and no build step. Open `index.html` and it runs. It is designed around a day/night theme that switches with an animated transition: day is nature (warm cream, forest green and amber), night is code (cyan and indigo glow on dark glass). Depth is real: sections arrive from depth as you scroll and settle flat while you read, cards tilt and catch a light sheen under the pointer, and the hero has a floating 3D wireframe scene. Every colour, spacing and motion value comes from a single set of design tokens.

Sections:

- **Hero:** who I am, what I do, and a few numbers worth checking.
- **About:** background, how I approach engineering, and where the security-first habit came from.
- **Superpowers:** the tools and languages I work in.
- **Career:** a timeline of roles and education, most recent first.
- **Projects:** side projects, filterable by technology. Most are shipped and public.
- **Say Hi:** a contact form, plus links to GitHub, LinkedIn, email and my résumé.

## 🛠️ Built With

No dependencies. Nothing to install to run the site. The tooling below is optional and never shipped.

- **HTML5** for semantic structure.
- **Modern CSS** using custom properties, grid, `clamp()` and the View Transitions API.
- **Vanilla JavaScript** as ES modules, with `IntersectionObserver` for scroll behaviour. Scroll depth and pointer tilt are two small modules that write CSS custom properties; the CSS does the 3D.
- **Three.js**, vendored in `assets/vendor/` (not a CDN) and used for the hero scene only. It is loaded lazily after the page is up, and only on capable devices; otherwise a static CSS backdrop stays.
- **Self-hosted fonts** (Lato, JetBrains Mono), with metric-matched fallbacks so the font swap does not shift layout.

Accessibility and motion are treated as requirements rather than extras: semantic landmarks, a skip link, visible focus states, keyboard-operable controls, AA contrast in both themes, and a single `prefers-reduced-motion` block that disables the animation without hiding any content.

## 📂 Repository Structure

```text
index.html                  Single page. Semantic markup, one section per block.

assets/css/
  01-tokens.css             Both palettes, neon/glass/glow/scene tokens, type
                            scale, spacing, motion. The only file with literal
                            colours; the contrast table is checked by check.py.
  02-base.css               Self-hosted @font-face (with fallbacks), reset,
                            typography, focus states, skip link.
  03-layout.css             Shell, sidebar, hero backdrop and canvas slot,
                            section rhythm, breakpoints.
  04-components.css         Glass surfaces, cards, tiles, timeline, chips,
                            buttons, form, glare and edge-glow layers.
  05-motion.css             Reveal states, the 3D transform composite, scroll
                            depth rules, reduced-motion block.

assets/js/                  ES modules, no bundler.
  theme.js                  Day/night toggle, persistence, circular wipe.
  nav.js                    Mobile menu, scroll-spy, scroll progress.
  reveal.js                 Shared scroll reveals and count-up.
  depth.js                  Scroll progress (--p) for [data-depth] elements.
  pointer.js                Tilt, glare and parallax on [data-tilt], ambient light.
  trail.js                  Cursor trail on one canvas: leaves by day, sparks by night.
  hero.js                   Magnetic buttons, stat animation.
  timeline.js               Scroll-linked career line.
  filters.js                Project filtering with FLIP.
  contact.js                Form validation and submit states.
  scene-gate.js             Decides whether the hero scene may load, then loads it.
  hero-scene.js             The Three.js hero scene (dynamic import only).
  analytics.js              Loads analytics after the page has loaded.
  main.js                   Entry point.

assets/vendor/              Pinned Three.js build (hero scene only).
assets/fonts/               Self-hosted Lato and JetBrains Mono (latin subset).
assets/images/              Photos, logos, favicon.

scripts/check.py            Static checks. Development only, never shipped.
scripts/tests/              Node tests for the pure functions. Development only.
scripts/measure.py          Lighthouse runner (3 runs, median). Development only.
docs/superpowers/           Design specs and implementation plans.
```

## 🧪 Checks

`scripts/check.py` verifies that every referenced asset exists, that tags are balanced and properly nested, that external links open safely, that filter chips and project tags agree, that no colour is hardcoded outside the tokens file or in JavaScript, that every text colour pair meets WCAG AA in both themes, that the vendored Three.js is local and stays off the first-paint path, and that first-paint JavaScript stays under 30 KB gzip.

```bash
python3 scripts/check.py
node --test scripts/tests/*.test.mjs
```

To view the site locally, serve it rather than opening the file directly. ES modules will not load over `file://`. Use a compressing server so measurements are fair.

```bash
npx --yes serve@14 -l 8000
```

To measure performance (Lighthouse, mobile preset, real throttling, median of 3) against the local server, or against the live site after a deploy:

```bash
python3 scripts/measure.py
python3 scripts/measure.py https://kishanraj427.github.io/
```
