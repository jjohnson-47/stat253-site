"""Build and validate the exact files served by the public course site."""

import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess

from validate import validate


ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compare-fall", action="store_true",
                        help="require identical files to the initial public Fall release")
    args = parser.parse_args()
    public = ROOT / "public"
    output = ROOT / "_site"
    config = json.loads((ROOT / "course.json").read_text())
    validate(public, config)
    hashes = {
        path.relative_to(public).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest()
        for path in sorted(public.rglob("*")) if path.is_file()
    }
    if "build-manifest.json" in hashes:
        raise SystemExit("The build generates its own deployment manifest.")
    if args.compare_fall:
        baseline = json.loads((ROOT / "releases/fall-baseline.json").read_text())
        if hashes != baseline["files"]:
            raise SystemExit("Content differs from the public Fall release.")
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    changed = subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT)
    if output.exists():
        shutil.rmtree(output)
    shutil.copytree(public, output)
    manifest = {"source_commit": revision, "source_dirty": bool(changed), "files": hashes}
    (output / "build-manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print(f"Validated {len(hashes)} published files and {len(config['items'])} activity routes.")


if __name__ == "__main__":
    main()
