"""Publish the Python solver and its default scenario for the static website."""

from pathlib import Path
from shutil import copyfile

from solve import visualization_json

OUTPUT = Path(__file__).resolve().parents[1] / "docs" / "data"


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    copyfile(Path(__file__).with_name("solve.py"), OUTPUT / "wave_solver.py")
    (OUTPUT / "packet.json").write_text(visualization_json() + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
