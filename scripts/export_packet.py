"""Export the coursework wave packet as a static dataset for the browser."""

import json
from pathlib import Path

import numpy as np

from solve import H1, H2, R1, R2, solve

OUTPUT = Path(__file__).resolve().parents[1] / "docs" / "data" / "packet.json"


def main():
    times = np.arange(0, 1801, 10)
    x, displacement, _ = solve(16000, 4096, times)
    # Resample the same distance window as the coursework figure.
    display_x = np.linspace(-2400, 2400, 401)
    frames = np.array([np.interp(display_x, x, frame) for frame in displacement])
    packet = {
        "distanceMinM": int(display_x[0]),
        "distanceMaxM": int(display_x[-1]),
        "timeStepS": int(times[1]),
        "upperLayer": {"depthM": H1, "densityKgM3": R1},
        "lowerLayer": {"depthM": H2, "densityKgM3": R2},
        "frames": frames.round(5).tolist(),
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(packet, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
