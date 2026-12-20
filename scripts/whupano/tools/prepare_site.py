"""Prepare the full WHUPano gallery from WebPreview and the original Canon CR2 files."""

import csv
import json
import math
import shutil
import struct
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from fractions import Fraction
from pathlib import Path, PureWindowsPath


DATASET = Path("../..")
# Keep the original 24 previews on page one.
INDOOR = [218, 138, 160, 438, 258, 171, 346, 156, 268, 332, 177, 235]
OUTDOOR = [
    100586,
    100115,
    101011,
    100774,
    100970,
    100864,
    100921,
    100523,
    100509,
    100526,
    101027,
    100190,
]
METRICS = ("dr998_ev", "top1_share", "upper_share")


def gallery_order(assets):
    remaining = {item["id"]: item for item in assets}
    for pair in zip(INDOOR, OUTDOOR, strict=True):
        for number in pair:
            yield remaining.pop(f"{number}CANON")

    # Mix the two categories across the remaining pages in proportion to their size.
    ranks = {}
    for category in ("indoor", "outdoor"):
        keys = [k for k, item in remaining.items() if item["category"] == category]
        for i, key in enumerate(keys):
            ranks[key] = i / len(keys)
    for key in sorted(remaining, key=ranks.__getitem__):
        yield remaining[key]


def read_frame(path):
    with path.open("rb", buffering=0) as file:
        raw = file.read(4096)

    def entries(offset):
        count = struct.unpack_from("<H", raw, offset)[0]
        fields = raw[offset + 2 : offset + 2 + 12 * count]
        return {tag: value for tag, _, _, value in struct.iter_unpack("<HHII", fields)}

    if raw[:4] != b"II*\0" or raw[8:10] != b"CR":
        raise ValueError(f"Unexpected CR2 header in {path.name}")
    root = entries(struct.unpack_from("<I", raw, 4)[0])
    exif = entries(root[0x8769])
    stamp = exif[0x9003]
    date = raw[stamp : stamp + 19].decode("ascii")
    duration = Fraction(*struct.unpack_from("<II", raw, exif[0x829A]))
    return date, exif[0x8827], duration


def capture_info(row, pool):
    project = json.loads((DATASET / row["pts_path"]).read_bytes())["project"]
    groups = [
        [im for im in group["images"] if im.get("include", True)]
        for group in project["imagegroups"]
    ]
    groups = [g for g in groups if g]
    (per_view,) = {len(g) for g in groups}
    directory = DATASET / row["raw_dir"]
    files = [
        directory / PureWindowsPath(im["filename"]).name
        for group in groups
        for im in group
    ]
    dates, isos, speeds = zip(*pool.map(read_frame, sorted(files)), strict=True)
    start = datetime.strptime(min(dates), "%Y:%m:%d %H:%M:%S")
    end = datetime.strptime(max(dates), "%Y:%m:%d %H:%M:%S")
    (iso,) = set(isos)
    return {
        "date": start.date().isoformat(),
        "time": f"{start:%H:%M}–{end:%H:%M}",
        "duration_s": int((end - start).total_seconds()),
        "iso": iso,
        "shutter": [str(min(speeds)), str(max(speeds))],
        "views": len(groups),
        "per_view": per_view,
    }


def main():
    source = Path("public")
    target = Path("whupano")
    assets = json.loads((source / "manifest.json").read_bytes())
    with Path("../analysis/scene_metrics.csv").open(
        encoding="utf-8-sig", newline=""
    ) as f:
        metrics = {r["scene_id"]: r for r in csv.DictReader(f)}
    with (DATASET / "PanoramaShoot/_audit/scenes.csv").open(
        encoding="utf-8-sig", newline=""
    ) as f:
        scenes = {(r["category"], r["scene_id"]): r for r in csv.DictReader(f)}

    if len(assets) != len(metrics) or {item["id"] for item in assets} != metrics.keys():
        raise ValueError("Scene list and previews do not match")

    gallery = []
    with ThreadPoolExecutor(12) as pool:
        for asset in gallery_order(assets):
            key, category = asset["id"], asset["category"]
            if metrics[key]["category"] != category:
                raise ValueError(f"Category mismatch for {key}")
            entry = dict(id=key, category=category)
            for field in METRICS:
                value = float(metrics[key][field])
                if not math.isfinite(value):
                    raise ValueError(f"Missing {field} for {key}")
                entry[field] = round(value, 6)
            for kind in ("erp", "balls"):
                name = f"{kind}/{category}/{key}.webp"
                if asset[kind] != name or (source / name).is_symlink():
                    raise ValueError(f"Unexpected preview path for {key}")
                (target / name).parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(source / name, target / name)
                entry[kind] = name
            entry["capture"] = capture_info(scenes[category, key], pool)
            gallery.append(entry)
    index = target / "manifest.json"
    index.write_text(
        json.dumps(gallery, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    print(f"Prepared {len(gallery)} pairs in {target}")


if __name__ == "__main__":
    main()
