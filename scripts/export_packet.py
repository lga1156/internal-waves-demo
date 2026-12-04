"""Export the coursework initial wave packet's Fourier coefficients."""

import json
from pathlib import Path

import numpy as np

from solve import G, H1, H2, R1, R2, initial_packet

OUTPUT = Path(__file__).resolve().parents[1] / "docs" / "data" / "spectrum.json"


def main():
    length = 16000
    nodes = 4096
    spacing = length / nodes
    x = np.arange(nodes) * spacing - length / 2
    displacement, _ = initial_packet(x)
    coefficients = np.fft.rfft(displacement) / nodes
    wave_numbers = 2 * np.pi * np.fft.rfftfreq(nodes, d=spacing)
    # The zero mode vanishes. Only significant positive frequencies are stored;
    # their negative-frequency partners are complex conjugates.
    modes = [
        [float(k), float(a.real), float(a.imag)]
        for k, a in zip(wave_numbers[1:-1], coefficients[1:-1])
        if abs(a) > 1e-12
    ]
    spectrum = {
        "gravity": G,
        "domainLengthM": length,
        "distanceMinM": -2400,
        "distanceMaxM": 2400,
        "sampleCount": 401,
        "durationS": 1800,
        "upperLayer": {"depthM": H1, "densityKgM3": R1},
        "lowerLayer": {"depthM": H2, "densityKgM3": R2},
        "modes": modes,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(spectrum, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
