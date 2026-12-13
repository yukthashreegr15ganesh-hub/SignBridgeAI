"""Reproducible ISL dataset preparation, deduplication, and leakage-free splitting."""

import argparse
import collections
import hashlib
import json
import shutil
import urllib.request
import zipfile
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image
from sklearn.cluster import AgglomerativeClustering
from sklearn.model_selection import StratifiedGroupKFold

DATASET_URL = "https://github.com/ayeshatasnim-h/Indian-Sign-Language-dataset/raw/main/dataset_ISL.zip"
PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "data"
RAW_ZIP = DATA_DIR / "raw" / "dataset_ISL.zip"
EXTRACTED_DIR = DATA_DIR / "extracted"
PROCESSED_DIR = DATA_DIR / "processed"
REF_DIR = PROJECT_ROOT / "frontend" / "public" / "isl_references"


def download_dataset(zip_path: Path = RAW_ZIP) -> None:
    zip_path.parent.mkdir(parents=True, exist_ok=True)
    if zip_path.exists() and zip_path.stat().st_size > 100_000_000:
        print(f"Dataset archive already present at {zip_path} ({zip_path.stat().st_size} bytes).")
        return
    print(f"Downloading ISL dataset from {DATASET_URL}...")
    urllib.request.urlretrieve(DATASET_URL, zip_path)
    print(f"Downloaded {zip_path.stat().st_size} bytes.")


def extract_dataset(zip_path: Path = RAW_ZIP, extract_dir: Path = EXTRACTED_DIR) -> None:
    if extract_dir.exists() and any(extract_dir.iterdir()):
        print(f"Dataset already extracted at {extract_dir}.")
        return
    extract_dir.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zip_path, "r") as zf:
        zf.extractall(extract_dir)
    print(f"Extracted archive to {extract_dir}.")


def compute_image_signature(img_path: Path) -> Tuple[np.ndarray, Tuple[int, int], float]:
    """Return normalized 16x16 RGB vector, original size, and Laplacian-like sharpness score."""
    with Image.open(img_path) as im:
        orig_size = im.size
        rgb = im.convert("RGB")
        thumb = rgb.resize((16, 16), Image.Resampling.BILINEAR)
        vec = np.asarray(thumb, dtype=np.float32).flatten() / 255.0
        vec = vec / (np.linalg.norm(vec) + 1e-8)

        gray = np.asarray(rgb.convert("L"), dtype=np.float32)
        if gray.shape[0] >= 3 and gray.shape[1] >= 3:
            lap = (
                -4 * gray[1:-1, 1:-1]
                + gray[:-2, 1:-1]
                + gray[2:, 1:-1]
                + gray[1:-1, :-2]
                + gray[1:-1, 2:]
            )
            sharpness = float(np.var(lap))
        else:
            sharpness = 0.0
    return vec, orig_size, sharpness


def cluster_class_images(
    records: List[dict], distance_threshold: float = 0.015
) -> List[int]:
    """Group augmented/near-duplicate variants of the same frame using average-linkage cosine clustering."""
    if len(records) <= 1:
        return [0] * len(records)
    features = np.stack([r["sig"] for r in records])
    clustering = AgglomerativeClustering(
        n_clusters=None,
        metric="cosine",
        linkage="average",
        distance_threshold=distance_threshold,
    )
    return clustering.fit_predict(features).tolist()


def prepare_manifest(
    extract_dir: Path = EXTRACTED_DIR,
    processed_dir: Path = PROCESSED_DIR,
    ref_dir: Path = REF_DIR,
    seed: int = 42,
) -> Dict:
    processed_dir.mkdir(parents=True, exist_ok=True)
    ref_dir.mkdir(parents=True, exist_ok=True)

    classes = sorted([d.name.upper() for d in extract_dir.iterdir() if d.is_dir()])
    label_to_idx = {label: idx for idx, label in enumerate(classes)}

    all_items = []
    class_stats = {}
    duplicates_removed = 0

    for cls_dir in sorted([d for d in extract_dir.iterdir() if d.is_dir()]):
        label = cls_dir.name.upper()
        seen_md5 = set()
        cls_records = []

        for img_path in sorted(cls_dir.iterdir()):
            if img_path.suffix.lower() not in {".jpg", ".jpeg", ".png"}:
                continue
            raw_bytes = img_path.read_bytes()
            md5 = hashlib.md5(raw_bytes).hexdigest()
            if md5 in seen_md5:
                duplicates_removed += 1
                continue
            seen_md5.add(md5)

            vec, orig_size, sharpness = compute_image_signature(img_path)
            cls_records.append(
                {
                    "path": str(img_path.relative_to(PROJECT_ROOT)).replace("\\", "/"),
                    "abs_path": img_path,
                    "label": label,
                    "label_idx": label_to_idx[label],
                    "md5": md5,
                    "width": orig_size[0],
                    "height": orig_size[1],
                    "sharpness": sharpness,
                    "sig": vec,
                }
            )

        cluster_ids = cluster_class_images(cls_records)
        for rec, cid in zip(cls_records, cluster_ids):
            rec["group_id"] = f"{label}_{cid}"

        # Pick best representative reference image for Learning Centre
        best_ref = max(
            cls_records,
            key=lambda r: (1 if min(r["width"], r["height"]) >= 200 else 0, r["sharpness"]),
        )
        shutil.copy2(best_ref["abs_path"], ref_dir / f"{label}.jpg")

        cluster_sizes = collections.Counter(cluster_ids)
        class_stats[label] = {
            "raw_count": len(list(cls_dir.iterdir())),
            "dedup_count": len(cls_records),
            "cluster_count": len(cluster_sizes),
            "largest_cluster": max(cluster_sizes.values()),
            "reference_source": best_ref["path"],
        }

        for rec in cls_records:
            rec.pop("sig")
            rec.pop("abs_path")
            all_items.append(rec)

    # Leakage-free stratified group split: ~70% train, ~15% val, ~15% test
    y = np.array([item["label_idx"] for item in all_items])
    groups = np.array([item["group_id"] for item in all_items])
    indices = np.arange(len(all_items))

    # Split into 7 folds; 5 folds (~71.4%) train, 1 fold (~14.3%) val, 1 fold (~14.3%) test
    sgkf = StratifiedGroupKFold(n_splits=7, shuffle=True, random_state=seed)
    folds = list(sgkf.split(indices, y, groups))
    test_idx = set(folds[0][1].tolist())
    val_idx = set(folds[1][1].tolist())

    split_counts = collections.Counter()
    train_groups, val_groups, test_groups = set(), set(), set()

    for idx, item in enumerate(all_items):
        if idx in test_idx:
            item["split"] = "test"
            test_groups.add(item["group_id"])
        elif idx in val_idx:
            item["split"] = "val"
            val_groups.add(item["group_id"])
        else:
            item["split"] = "train"
            train_groups.add(item["group_id"])
        split_counts[item["split"]] += 1

    assert len(train_groups & val_groups) == 0, "Data leakage between train and val!"
    assert len(train_groups & test_groups) == 0, "Data leakage between train and test!"
    assert len(val_groups & test_groups) == 0, "Data leakage between val and test!"

    manifest = {
        "dataset_source": "https://github.com/ayeshatasnim-h/Indian-Sign-Language-dataset",
        "license": "Apache-2.0",
        "classes": classes,
        "label_to_idx": label_to_idx,
        "total_raw_images": sum(v["raw_count"] for v in class_stats.values()),
        "duplicates_removed": duplicates_removed,
        "total_unique_images": len(all_items),
        "split_counts": dict(split_counts),
        "class_stats": class_stats,
        "items": all_items,
    }

    (processed_dir / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    summary = {k: v for k, v in manifest.items() if k != "items"}
    (processed_dir / "dataset_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")

    print("Dataset preparation complete:")
    print(f"  Classes: {len(classes)} ({classes[0]}..{classes[-1]})")
    print(f"  Raw images: {manifest['total_raw_images']}, Duplicates removed: {duplicates_removed}")
    print(f"  Unique images: {manifest['total_unique_images']}")
    print(f"  Splits (group-isolated): {dict(split_counts)}")
    return manifest


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--download", action="store_true", help="Download archive if missing")
    args = parser.parse_args()

    if args.download:
        download_dataset()
    extract_dataset()
    prepare_manifest()


if __name__ == "__main__":
    main()
