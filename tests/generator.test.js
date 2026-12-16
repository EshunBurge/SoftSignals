import test from "node:test";
import assert from "node:assert/strict";
import {
  buildFlowGrid,
  createNoise,
  createVortices,
  fractalNoise,
  randomFrom,
  sampleFlowGrid
} from "../src/generator.js";

test("seeded random streams are repeatable and stay in [0, 1)", () => {
  const first = randomFrom(12345);
  const second = randomFrom(12345);
  const values = Array.from({ length: 1000 }, () => first());

  assert.deepEqual(values, Array.from({ length: 1000 }, () => second()));
  assert.ok(values.every((value) => value >= 0 && value < 1));
  assert.ok(new Set(values).size > 990);
});

test("noise is deterministic for the same seed and differs across seeds", () => {
  const first = createNoise(78);
  const repeated = createNoise(78);
  const other = createNoise(79);
  const points = [[0, 0], [1.25, 4.5], [-8.75, 2.125], [37.2, -11.8]];

  for (const [x, y] of points) {
    assert.equal(first(x, y), repeated(x, y));
    assert.ok(Number.isFinite(first(x, y)));
  }
  assert.notEqual(first(1.25, 4.5), other(1.25, 4.5));
});

test("noise wraps smoothly at its 256-cell period", () => {
  const noise = createNoise(901);
  const sample = noise(3.125, -7.5);

  assert.ok(Math.abs(sample - noise(259.125, -7.5)) < 1e-10);
  assert.ok(Math.abs(sample - noise(3.125, 248.5)) < 1e-10);
});

test("noise varies continuously around a sample point", () => {
  const noise = createNoise(41);
  const center = noise(12.375, -4.25);
  const nearby = noise(12.3751, -4.25);

  assert.ok(Math.abs(center - nearby) < 0.001);
});

test("warped fractal noise is deterministic and evolves smoothly over time", () => {
  const noise = createNoise(714);
  const sample = fractalNoise(noise, 0.8, -1.2, 2.5);
  const sameSample = fractalNoise(createNoise(714), 0.8, -1.2, 2.5);
  const evolvedSample = fractalNoise(noise, 0.8, -1.2, 3.5);

  assert.equal(sample, sameSample);
  assert.ok(Number.isFinite(sample));
  assert.notEqual(sample, evolvedSample);
});

test("curl-flow grids are repeatable, finite, and approximately divergence-free", () => {
  const first = buildFlowGrid(createNoise(2026), 320, 192, 1.25, 1, 32);
  const repeated = buildFlowGrid(createNoise(2026), 320, 192, 1.25, 1, 32);
  const evolved = buildFlowGrid(createNoise(2026), 320, 192, 2.25, 1, 32);

  assert.deepEqual(first.vectors, repeated.vectors);
  assert.notDeepEqual(first.vectors, evolved.vectors);
  assert.ok([...first.vectors].every(Number.isFinite));
  assert.ok(first.vectors.some((value) => value !== 0));

  let maximumDivergence = 0;
  for (let row = 1; row < first.rows - 1; row++) {
    for (let column = 1; column < first.columns - 1; column++) {
      const current = (row * first.columns + column) * 3;
      const left = current - 3;
      const right = current + 3;
      const above = current - first.columns * 3;
      const below = current + first.columns * 3;
      const divergence = (
        (first.vectors[right] - first.vectors[left])
        + (first.vectors[below + 1] - first.vectors[above + 1])
      ) / 64;
      maximumDivergence = Math.max(maximumDivergence, Math.abs(divergence));
    }
  }
  assert.ok(maximumDivergence < 1e-6);
});

test("flow-grid sampling interpolates safely, including outside the canvas", () => {
  const grid = buildFlowGrid(createNoise(18), 256, 192, 0.5, 1.2, 32);
  const sample = new Float32Array(3);

  assert.equal(sampleFlowGrid(grid, 48, 64, sample), sample);
  assert.ok([...sample].every(Number.isFinite));
  assert.ok(sample[2] >= 0 && sample[2] <= 1);
  assert.ok([...sampleFlowGrid(grid, -10, 300, sample)].every(Number.isFinite));
  assert.throws(() => buildFlowGrid(createNoise(1), 0, 100, 0), RangeError);
});

test("seeded soft-core vortices add finite, repeatable swirls to the flow grid", () => {
  const vortices = createVortices(551, 320, 192);
  const repeatedVortices = createVortices(551, 320, 192);
  const grid = buildFlowGrid(createNoise(551), 320, 192, 0.8, 1, 32, vortices);
  const noiseOnly = buildFlowGrid(createNoise(551), 320, 192, 0.8, 1, 32);

  assert.deepEqual(vortices, repeatedVortices);
  assert.ok(vortices.length >= 3);
  assert.ok(vortices.every(({ x, y, coreRadius, circulation }) => (
    x >= 0 && x <= 320
    && y >= 0 && y <= 192
    && coreRadius > 0
    && Number.isFinite(circulation)
  )));
  assert.notDeepEqual(grid.vectors, noiseOnly.vectors);
  assert.ok([...grid.vectors].every(Number.isFinite));
  assert.throws(() => createVortices(1, 0, 100), RangeError);
});
