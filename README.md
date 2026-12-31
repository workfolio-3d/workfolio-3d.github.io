# Workfolio

Open `index.html` by double-clicking it, or put the folder on any web host. There is nothing to install.

## Put in the real websites
1. Put the pictures in `media/<slug>/`, about 1200 px wide, WebP. `cover.webp` is on the ribbon, `detail.webp` is uncovered on hover.
2. In `js/projects.js`, change the name, texts, `url`, `cover`, `images` and `hover`. Until `url` is filled in, a project page says "Live link to be added".
   To show other pictures on the project page than on the slider and the wall, list them in `shots`. BUNBITE does this: its 10 pictures are in `media/bunbite/showcase/`, 1600 px wide.
3. Run `node js/make-images.js`. It is needed only for opening the page by double-click, because browsers do not let 3D read picture files there.

The first project's name and the short intro text are also written in `index.html`, so they show before the scripts load. Change them there too.

The logo is drawn in `index.html` (in the header of every page) and in `favicon.svg`. The pages `about/`, `services/`, `contact/` and `work/` still open at their own address, but nothing links to them.
Each project has its own address, such as `/work/saanjh/`. For a new one, copy a folder in `work/`, give it the new slug, and change the title and the preloaded picture at the top of its `index.html`.

## Where things are
- `js/ring.js`: the slider, one scroll per project. `STEP` at the top is how long a step takes.
- `js/draw.js`: Three.js and the hover shader. It runs in a worker so the page stays quick.
- `js/wall.js`: the wall of floating pictures (the Slider / Wall switch at the top). `js/draw.js` draws it too. Pictures come from the same `images` lists.
- `js/screen.js` and `js/screen-draw.js`: the curved screen on a project page, with its reflection. It shows every picture in `images`, one at a time.
- `js/theme.js`: the light and dark switch. The colors are at the top of `css/style.css` (`--bg`, `--fg`); the same background is in `PAPER` in `js/theme.js`.
- `js/sound.js`: the background music. `VOLUME` is at the top.
- `js/cursor.js`: the arrow cursor. `js/intro.js`: the opening. `css/style.css`: all styling.
