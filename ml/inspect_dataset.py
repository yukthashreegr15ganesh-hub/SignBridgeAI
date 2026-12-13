"""Inspect ISL dataset structure, augmentation clusters, and MediaPipe HandLandmarker coverage."""

import collections
from pathlib import Path
import numpy as np
from PIL import Image
import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision as mp_vision

DATASET_DIR = Path(r"C:\Users\Admin\.gemini\antigravity\scratch\SignBridgeAI\data\extracted")
MODEL_PATH = Path(r"C:\Users\Admin\.gemini\antigravity\scratch\SignBridgeAI\ml\assets\hand_landmarker.task")


def upscale_and_pad(pil_img: Image.Image, target_size: int = 256, pad: int = 24) -> np.ndarray:
    rgb = pil_img.convert("RGB")
    resized = rgb.resize((target_size, target_size), Image.Resampling.BICUBIC)
    canvas = Image.new("RGB", (target_size + 2 * pad, target_size + 2 * pad), (128, 128, 128))
    canvas.paste(resized, (pad, pad))
    return np.asarray(canvas, dtype=np.uint8)


def main():
    base_options = mp_python.BaseOptions(model_asset_path=str(MODEL_PATH))
    options = mp_vision.HandLandmarkerOptions(
        base_options=base_options,
        running_mode=mp_vision.RunningMode.IMAGE,
        num_hands=2,
        min_hand_detection_confidence=0.35,
        min_hand_presence_confidence=0.35,
    )
    landmarker = mp_vision.HandLandmarker.create_from_options(options)

    per_class = {}
    sample_indices = list(range(0, 486, 12))  # 41 images evenly spaced per class

    for cls_dir in sorted(DATASET_DIR.iterdir()):
        files = sorted(cls_dir.iterdir())
        counts = collections.Counter()
        for idx in sample_indices:
            if idx >= len(files):
                continue
            with Image.open(files[idx]) as im:
                arr = upscale_and_pad(im, target_size=256, pad=24)
            mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=arr)
            res = landmarker.detect(mp_img)
            n_hands = len(res.hand_landmarks) if res.hand_landmarks else 0
            counts[n_hands] += 1
        total = sum(counts.values())
        detected = total - counts[0]
        per_class[cls_dir.name] = {
            "total": total,
            "detected": detected,
            "rate": round(detected / total, 3) if total else 0.0,
            "0_hands": counts[0],
            "1_hand": counts[1],
            "2_hands": counts[2],
        }
        print(
            f"Class {cls_dir.name.upper()}: detected {detected}/{total} ({per_class[cls_dir.name]['rate']*100:.1f}%) "
            f"[0h={counts[0]}, 1h={counts[1]}, 2h={counts[2]}]"
        )

    landmarker.close()
    avg_rate = sum(v["detected"] for v in per_class.values()) / sum(v["total"] for v in per_class.values())
    print(f"\nOverall MediaPipe detection rate across sampled images: {avg_rate*100:.1f}%")


if __name__ == "__main__":
    main()
