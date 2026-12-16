# Soft Signals

Soft Signals is a complete, dependency-free deep-field observatory. Every visualization is simulated in your browser, settings stay on your device, and nothing is sent to a server.

## Requirements

Node.js 20 or newer. There are no package dependencies to install.

## Develop locally

```sh
npm run dev
```

Open <http://localhost:5173>. Reload the page after changing files.

Alternatively, build the static site and preview the production output:

```sh
npm run build
npm run preview
```

The deployable site is written to `dist/`. It can be hosted on GitHub Pages, Netlify, Cloudflare Pages, or any static file host. The included GitHub Actions workflow runs checks, tests, and a production build on pushes and pull requests.

## Project commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Serve the source site at `http://localhost:5173` |
| `npm run check` | Check app selectors and local asset references |
| `npm test` | Run the built-in Node.js test suite |
| `npm run build` | Create the static production site in `dist/` |
| `npm run preview` | Serve the production build at `http://localhost:4173` |
| `npm run verify` | Run checks, tests, and a production build |

## Run an observation

- Choose a simulation preset, then adjust its spectral filter, model, particle density, drift speed, and field scale.
- Adjust **Trail persistence** to trade crisp, short marks for longer, layered streamlines.
- Move your pointer over the canvas to perturb the field. Turn off **Local perturbation** to keep it undisturbed.
- Pause with the canvas control or **Space**, create a new variation with **R**, and export a PNG with **S**.
- Use **Share this study** to copy a link with the current settings and seed. Anyone opening it will see the same reproducible starting point.
- Your latest settings are saved in this browser. **Reset settings** restores the Nebula Filament starting model.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Pause or resume |
| `R` | Create a new variation |
| `S` | Export a PNG |
| `?` | Open the field guide |

## Simulation models

- **Nebula dynamics** — a seeded, vortex-rich curl field advects tracers through changing currents.
- **Orbital mechanics** — particles follow loose elliptical paths around a slowly shifting center.
- **Spacetime contours** — animated warped noise forms layered, topographic isolines.

## How the field is made

The flow mode builds a seeded, four-octave fractal potential with domain warping, then layers in soft-core vortices. Taking the potential's discrete curl produces an approximately divergence-free base field; the vortex swirls add stable eddies without hard singularities. The combined field is calculated on a coarse grid and interpolated between grid points. Particles follow it with an adaptive fourth-order Runge–Kutta step, capped to keep fast-moving particles from skipping over tight turns. The same seed recreates the same field and starting particle distribution.

The star map is also generated from the seed, and the canvas readouts report elapsed simulation time and the active field resolution. These are stylized generative models, not astronomical observations or physical predictions. Soft Signals respects the operating system's reduced-motion preference and pauses the animation when the page is in the background.
