// Reconstruct the real Fourier series from the positive-frequency coefficients.
export function createPacketModel(spectrum) {
  const { modes, sampleCount, distanceMinM, distanceMaxM, domainLengthM, gravity } = spectrum;
  const profiles = modes.map(([k, real, imaginary]) =>
    Float64Array.from({ length: sampleCount }, (_, index) => {
      const x = distanceMinM + index * (distanceMaxM - distanceMinM) / (sampleCount - 1);
      const angle = k * (x + domainLengthM / 2);
      return 2 * (real * Math.cos(angle) - imaginary * Math.sin(angle));
    })
  );
  const frequencies = new Float64Array(modes.length);
  const displacement = new Float64Array(sampleCount);
  setLayers(spectrum.upperLayer, spectrum.lowerLayer);

  function setLayers(upper, lower) {
    for (const [index, [k]] of modes.entries()) {
      const mass = (upper.densityKgM3 / Math.tanh(k * upper.depthM)
        + lower.densityKgM3 / Math.tanh(k * lower.depthM)) / k;
      frequencies[index] = Math.sqrt(gravity * (lower.densityKgM3 - upper.densityKgM3) / mass);
    }
  }

  function sample(seconds) {
    displacement.fill(0);
    for (let mode = 0; mode < profiles.length; mode++) {
      const weight = Math.cos(frequencies[mode] * seconds);
      const profile = profiles[mode];
      for (let index = 0; index < sampleCount; index++) {
        displacement[index] += weight * profile[index];
      }
    }
    return displacement;
  }

  return { setLayers, sample };
}
