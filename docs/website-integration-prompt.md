# Prompt: move the vortex illustration of shiptodata.com to the published library

Give everything below the line to the agent that works on the website repository, `ferrari212/en`.

**Before you do:** open
https://ferrari212.github.io/vortice-induced-ilustration/lib/v1/vortex-flow.js. It must show JavaScript code. If it
gives a 404, the library is not published yet.

---

## Task

The homepage of this repository (`ferrari212/en`, published at https://shiptodata.com) has a card named "Vortex flow
illustration". Its code is a hand-adapted copy of an old script. That script is now a TypeScript library with a public
address. Replace the copy with the library. **Visitors must see the same illustration as today.**

The library file:

```
https://ferrari212.github.io/vortice-induced-ilustration/lib/v1/vortex-flow.js
```

- Load this file at runtime, from this address. This is the owner's decision: a change in the library should reach the
  website without copying anything. Do not copy the file into this repository, and do not add a bundler or npm package.
- The address of the TypeScript source on raw.githubusercontent.com cannot work. Browsers do not run TypeScript, and
  GitHub serves those files as plain text that browsers refuse to run.
- Documentation: https://github.com/ferrari212/vortice-induced-ilustration

If the address gives a 404, stop and tell the owner. The library must be published first.

## How it works today

- `index.js`, lines 1 to 262: helper functions and `simulation1()`. It draws at most 240 red dots flowing past a
  cylinder, on pale blue. Lines 223 to 260 handle the play/pause button, reduced motion, pausing off screen, and
  resizing. The library now does all of this, except changing the button.
- `index.js`, from line 264: the vessel viewer, blog filters and old links. **Do not change these.**
- `templates/home.html`, lines 35 to 62: the card, with the `<canvas>` and the `.animation-toggle` button.
- `templates/layout.html` loads `/index.js` on every page as a classic script with `defer`. Keep it that way. A classic
  script can use `import()`, but not an `import` statement at the top.

## Changes

### 1. `index.js`

Replace lines 1 to 262 with this. The options reproduce today's look, so do not adjust them.

```js
// The illustration comes from https://github.com/ferrari212/vortice-induced-ilustration
const vortexLibrary =
  "https://ferrari212.github.io/vortice-induced-ilustration/lib/v1/vortex-flow.js";

async function startVortexIllustration(canvas) {
  const control = document.querySelector(".animation-toggle");
  const { createVortexStreet } = await import(vortexLibrary);
  const animation = createVortexStreet(canvas, {
    radius: ({ width }) => Math.min(28, width * 0.065),
    freeStream: 1,
    seeding: "domain",
    particleCount: ({ width }) => Math.min(240, width * 0.5),
    colors: ["#A60D0D"],
    background: "#DCE8F2",
    fade: 0.05,
    obstacleColor: "#011C40",
    onStateChange({ paused, running }) {
      control.textContent = paused ? "Play animation" : "Pause animation";
      control.setAttribute("aria-pressed", String(paused));
      canvas.dataset.running = String(running);
    },
  });
  control.addEventListener("click", () => animation.toggle());
  control.hidden = false;
}

const vortexCanvas = document.querySelector("canvas");
if (vortexCanvas) {
  // Without the library, the still picture behind the canvas stays visible and the button stays hidden.
  startVortexIllustration(vortexCanvas).catch(() => {});
}
```

Only the homepage has a canvas, so other pages do not load the library.

### 2. `templates/home.html`

In the vortex card:

1. Add a still picture before the canvas. It shows while the library loads, without JavaScript, and if GitHub Pages
   cannot be reached:

   ```html
   <img class="simulation-poster" src="/images/optimized/vortex-flow.webp" width="640" height="400" alt="" />
   ```

   Copy the picture from `docs/website-integration-poster.webp` in the library repository to
   `images/optimized/vortex-flow.webp`. The `alt` is empty because the canvas already has a label.
2. Add `hidden` to the `.animation-toggle` button. The script shows it once it works.
3. Say that the flow is mock-up data. Replace the text of the caption paragraph with:

   ```html
   The vortex illustration from my original portfolio.<br />The flow is mock-up data, not a simulation result.
   ```

4. Replace the link "Explore the original code" with a link to the examples, and keep its class:

   ```html
   <a class="figure-source" href="https://ferrari212.github.io/vortice-induced-ilustration/"
     >See more flow examples ↗</a
   >
   ```

   That page links to the source code.

### 3. `style.css`

Put the picture behind the canvas. Add this after the existing `canvas` rule:

```css
.simulation-poster {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.simulation-viewport canvas {
  position: relative;
}
```

### 4. `tests/browser.cjs`

`mainLayouts` fails on every external request. Allow this one address and nothing else:

```js
const vortexLibrary =
  "https://ferrari212.github.io/vortice-induced-ilustration/lib/v1/vortex-flow.js";
```

```js
await page.route("https://**/*", (route) => {
  if (route.request().url() === vortexLibrary) return route.continue();
  errors.push(
    "Unexpected external runtime dependency: " + route.request().url(),
  );
  return route.abort();
});
```

Add a check for when the library cannot be loaded, and call it next to the other checks at the end of the file:

```js
async function libraryUnavailable(browser) {
  const page = await newPage(browser, {
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(vortexLibrary, (route) => route.abort());
  await visit(page, baseURL + "/");
  assert(await page.locator(".simulation-poster").isVisible());
  assert(await page.locator(".animation-toggle").isHidden());
  assert.deepEqual(errors, []);
  console.log("Vortex library unavailable: still picture, no button PASS");
  await page.close();
}
```

Do not weaken any other check.

### 5. Documentation

- `README.md`: "No external runtime CDN is required" is no longer true. Say that the homepage illustration loads one
  file from the owner's GitHub Pages site, and shows a still picture if that fails.
- `docs/content-sources.md`: it calls the illustration an "original vortex simulation". Call it an illustration, and
  note that its flow is mock-up data.

## Things to know about this repository

- **The HTML files in the root folders are generated.** Edit `templates/`, then run `python scripts/build.py` to update
  them, and commit the result. Do not edit `index.html` by hand.
- **Leave `content/posts/post-two.md` alone** if it has uncommitted changes. They are the owner's. Do not commit, stash
  or discard them, and check that they are not part of your commit. They can still show up in the generated blog pages,
  so look at the generated changes before you commit them.
- **Existing tests rely on** `data-running` on the canvas, and on the exact texts "Play animation" and "Pause
  animation". The code above keeps them.
- **Do not add FEAScript or the creeping-flow example** to the homepage. It is too large: a test limits the homepage to
  450 kB. The library itself is 11 kB. That test does not count it, because browsers hide the size of files from other
  websites.
- **On Windows, `npm test` cannot finish.** `writingWorkflow` in `tests/browser.cjs` compares paths with `/`, so its
  test server answers every request with 404. This is an old problem and not part of this task. Run the full tests on
  Linux, or let the pull request run them.
- `npm test` does not run `tests/interactive.cjs`. Run it yourself.

## Done when

- [ ] The card looks and moves as before, at 1440, 768, 390 and 320 pixels wide.
- [ ] The button pauses and resumes. The animation stops off screen, and starts paused with reduced motion. A paused
      card now shows a still picture with particles, where the old code showed only the cylinder. This is intended.
- [ ] With the library address blocked, the card shows the still picture, no button, and no error.
- [ ] Only the homepage requests the library file.
- [ ] The caption says that the flow is mock-up data.
- [ ] `python -m unittest discover -s tests -p 'test_*.py'`, `npm test` and `node tests/interactive.cjs` pass.
- [ ] `git diff` shows no change to the vessel viewer, blog filters, old links or `post-two.md`.

Work on a branch and open a pull request to `master`. Pushing to `master` publishes the website, so leave the merge to
the owner.
