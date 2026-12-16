export function randomFrom(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let number = value;
    number = Math.imul(number ^ (number >>> 15), number | 1);
    number ^= number + Math.imul(number ^ (number >>> 7), number | 61);
    return ((number ^ (number >>> 14)) >>> 0) / 4294967296;
  };
}

export function createNoise(seed) {
  const random = randomFrom(seed);
  const permutation = new Uint8Array(512);
  const source = Array.from({ length: 256 }, (_, index) => index);
  for (let index = source.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [source[index], source[other]] = [source[other], source[index]];
  }
  for (let index = 0; index < permutation.length; index++) permutation[index] = source[index & 255];

  const fade = value => value * value * value * (value * (value * 6 - 15) + 10);
  const gradient = (hash, x, y) => {
    const quadrant = hash & 3;
    return ((quadrant & 1) ? -x : x) + ((quadrant & 2) ? -y : y);
  };
  const mix = (start, end, amount) => start + (end - start) * amount;
  return (x, y) => {
    const gridX = Math.floor(x) & 255;
    const gridY = Math.floor(y) & 255;
    x -= Math.floor(x);
    y -= Math.floor(y);
    const u = fade(x);
    const v = fade(y);
    const aa = permutation[permutation[gridX] + gridY];
    const ab = permutation[permutation[gridX] + gridY + 1];
    const ba = permutation[permutation[gridX + 1] + gridY];
    const bb = permutation[permutation[gridX + 1] + gridY + 1];
    return mix(
      mix(gradient(aa, x, y), gradient(ba, x - 1, y), u),
      mix(gradient(ab, x, y - 1), gradient(bb, x - 1, y - 1), u),
      v
    ) * 0.5;
  };
}

export function fractalNoise(noise, x, y, time = 0) {
  const warpX = noise(x * 0.43 + time * 0.015, y * 0.43 - time * 0.011 + 19.2);
  const warpY = noise(x * 0.43 - time * 0.012 + 47.7, y * 0.43 + time * 0.017 - 31.4);
  const warpedX = x + warpX * 0.72;
  const warpedY = y + warpY * 0.72;
  let total = 0;
  let weight = 1;
  let weightTotal = 0;

  for (let octave = 0; octave < 4; octave++) {
    const frequency = 2 ** octave;
    const phase = time * 0.018 * (octave + 1);
    total += noise(warpedX * frequency + phase, warpedY * frequency - phase * 0.72) * weight;
    weightTotal += weight;
    weight *= 0.52;
  }

  return total / weightTotal;
}

export function createVortices(seed, width, height) {
  if (!(width > 0) || !(height > 0)) {
    throw new RangeError("Vortex-field dimensions must be positive.");
  }

  const random = randomFrom(seed ^ 0x6d2b79f5);
  const count = Math.max(3, Math.min(7, Math.round(Math.min(width, height) / 120)));
  const size = Math.min(width, height);
  return Array.from({ length: count }, () => {
    const coreRadius = size * (0.035 + random() * 0.035);
    return {
      x: width * (0.12 + random() * 0.76),
      y: height * (0.12 + random() * 0.76),
      coreRadius,
      circulation: (random() < 0.5 ? -1 : 1) * coreRadius * (0.014 + random() * 0.012)
    };
  });
}

export function buildFlowGrid(noise, width, height, time, scale = 1, cellSize = 32, vortices = []) {
  if (!(width > 0) || !(height > 0) || !(cellSize > 0)) {
    throw new RangeError("Flow-grid dimensions and cell size must be positive.");
  }

  const columns = Math.ceil(width / cellSize) + 1;
  const rows = Math.ceil(height / cellSize) + 1;
  const frequency = 0.0038 * scale;
  const potential = new Float32Array(columns * rows);
  const vectors = new Float32Array(columns * rows * 3);
  const coordinateX = index => Math.min(width, index * cellSize);
  const coordinateY = index => Math.min(height, index * cellSize);

  for (let row = 0; row < rows; row++) {
    const y = coordinateY(row) * frequency;
    for (let column = 0; column < columns; column++) {
      const x = coordinateX(column) * frequency;
      potential[row * columns + column] = fractalNoise(noise, x, y, time);
    }
  }

  for (let row = 0; row < rows; row++) {
    const above = Math.max(0, row - 1);
    const below = Math.min(rows - 1, row + 1);
    const deltaY = coordinateY(below) - coordinateY(above) || 1;
    for (let column = 0; column < columns; column++) {
      const left = Math.max(0, column - 1);
      const right = Math.min(columns - 1, column + 1);
      const deltaX = coordinateX(right) - coordinateX(left) || 1;
      let curlX = (
        potential[below * columns + column] - potential[above * columns + column]
      ) / deltaY;
      let curlY = -(
        potential[row * columns + right] - potential[row * columns + left]
      ) / deltaX;
      const x = coordinateX(column);
      const y = coordinateY(row);
      for (const vortex of vortices) {
        const offsetX = x - vortex.x;
        const offsetY = y - vortex.y;
        const denominator = offsetX * offsetX + offsetY * offsetY + vortex.coreRadius ** 2;
        curlX -= vortex.circulation * offsetY / denominator;
        curlY += vortex.circulation * offsetX / denominator;
      }
      const magnitude = Math.hypot(curlX, curlY);
      const offset = (row * columns + column) * 3;
      vectors[offset] = curlX;
      vectors[offset + 1] = curlY;
      vectors[offset + 2] = Math.min(1, magnitude * cellSize * 2.4);
    }
  }

  return { columns, rows, cellSize, width, height, vectors };
}

export function sampleFlowGrid(grid, x, y, target) {
  const gridX = Math.min(grid.columns - 1, Math.max(0, x / grid.cellSize));
  const gridY = Math.min(grid.rows - 1, Math.max(0, y / grid.cellSize));
  const left = Math.floor(gridX);
  const top = Math.floor(gridY);
  const right = Math.min(left + 1, grid.columns - 1);
  const bottom = Math.min(top + 1, grid.rows - 1);
  const mixX = gridX - left;
  const mixY = gridY - top;
  const upperLeft = (top * grid.columns + left) * 3;
  const upperRight = (top * grid.columns + right) * 3;
  const lowerLeft = (bottom * grid.columns + left) * 3;
  const lowerRight = (bottom * grid.columns + right) * 3;

  for (let channel = 0; channel < 3; channel++) {
    const upper = grid.vectors[upperLeft + channel]
      + (grid.vectors[upperRight + channel] - grid.vectors[upperLeft + channel]) * mixX;
    const lower = grid.vectors[lowerLeft + channel]
      + (grid.vectors[lowerRight + channel] - grid.vectors[lowerLeft + channel]) * mixX;
    target[channel] = upper + (lower - upper) * mixY;
  }
  return target;
}
