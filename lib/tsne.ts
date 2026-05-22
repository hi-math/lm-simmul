function pairwiseDistSq(X: number[][]): number[][] {
  const n = X.length;
  const D = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const d = X[i].reduce((s, v, k) => s + (v - X[j][k]) ** 2, 0);
      D[i][j] = D[j][i] = d;
    }
  }
  return D;
}

function computeP(D: number[][], perplexity: number): number[][] {
  const n = D.length;
  const logPerp = Math.log(perplexity);
  const P = Array.from({ length: n }, () => Array(n).fill(0));

  for (let i = 0; i < n; i++) {
    let betaMin = -Infinity, betaMax = Infinity, beta = 1.0;

    for (let step = 0; step < 50; step++) {
      let sumP = 0, H = 0;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        P[i][j] = Math.exp(-D[i][j] * beta);
        sumP += P[i][j];
      }
      if (sumP < 1e-10) sumP = 1e-10;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        P[i][j] /= sumP;
        if (P[i][j] > 1e-10) H -= P[i][j] * Math.log(P[i][j]);
      }
      const diff = H - logPerp;
      if (Math.abs(diff) < 1e-5) break;
      if (diff > 0) { betaMin = beta; beta = betaMax === Infinity ? beta * 2 : (beta + betaMax) / 2; }
      else           { betaMax = beta; beta = betaMin === -Infinity ? beta / 2 : (beta + betaMin) / 2; }
    }
  }

  // Symmetrize
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      P[i][j] = Math.max((P[i][j] + P[j][i]) / (2 * n), 1e-12);

  return P;
}

export function runTsne(
  X: number[][],
  dims = 3,
  perplexity = 5,
  iterations = 600,
  onProgress?: (pct: number) => void,
): number[][] {
  const n = X.length;
  const D = pairwiseDistSq(X);
  const P = computeP(D, perplexity);

  // Random init
  const Y = Array.from({ length: n }, () =>
    Array.from({ length: dims }, () => (Math.random() - 0.5) * 1e-4)
  );
  const dY  = Array.from({ length: n }, () => Array(dims).fill(0));
  const gains = Array.from({ length: n }, () => Array(dims).fill(1.0));

  const eta = 200;
  let alpha = 0.5;

  for (let iter = 0; iter < iterations; iter++) {
    if (iter === 250) alpha = 0.8;
    const exagg = iter < 100 ? 4.0 : 1.0;

    // Q numerators (Student-t kernel)
    const num = Array.from({ length: n }, () => Array(n).fill(0));
    let Z = 0;
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const d2 = Y[i].reduce((s, v, k) => s + (v - Y[j][k]) ** 2, 0);
        const q = 1 / (1 + d2);
        num[i][j] = num[j][i] = q;
        Z += 2 * q;
      }
    if (Z < 1e-10) Z = 1e-10;

    // Gradient
    const grad = Array.from({ length: n }, () => Array(dims).fill(0));
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const Qij = num[i][j] / Z;
        const f = 4 * (exagg * P[i][j] - Qij) * num[i][j];
        for (let k = 0; k < dims; k++) grad[i][k] += f * (Y[i][k] - Y[j][k]);
      }

    // Update with momentum + adaptive gains
    for (let i = 0; i < n; i++)
      for (let k = 0; k < dims; k++) {
        gains[i][k] = Math.sign(grad[i][k]) !== Math.sign(dY[i][k])
          ? gains[i][k] + 0.2
          : Math.max(0.01, gains[i][k] * 0.8);
        dY[i][k] = alpha * dY[i][k] - eta * gains[i][k] * grad[i][k];
        Y[i][k] += dY[i][k];
      }

    // Center
    for (let k = 0; k < dims; k++) {
      const mean = Y.reduce((s, v) => s + v[k], 0) / n;
      for (let i = 0; i < n; i++) Y[i][k] -= mean;
    }

    if (onProgress && iter % 50 === 0) onProgress(Math.round((iter / iterations) * 100));
  }

  onProgress?.(100);
  return Y;
}
