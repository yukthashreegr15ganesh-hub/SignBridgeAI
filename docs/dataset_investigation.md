# Dataset Investigation — Indian Sign Language (ISL) Alphabet Dataset

## 1. Source & License

- **Repository**: https://github.com/ayeshatasnim-h/Indian-Sign-Language-dataset
- **License**: **Apache License 2.0** (`LICENSE` file in repository)
- **Attribution**: Contributors acknowledged in repository README (Ayesha Tasnim, Leela Surya Teja Mangamuri, Esha Gavali, Shivani Kamtikar, Urvi Lendhe).
- **Archive Used**: `dataset_ISL.zip` (`120,701,659` bytes via Git LFS).

## 2. Class Structure & Integrity

- **Total Classes**: 26 static English alphabet classes (`A` through `Z`, folders `a/` through `z/`).
- **Raw Image Count**: `12,637` JPEG images (`486` per class across 25 classes, `487` in `j/`).
- **Corrupt Files**: `0` unreadable/corrupted images.
- **Color Modes**: `12,253` RGB + `384` RGBA (converted uniformly to RGB during preprocessing).
- **Image Dimensions**: `12,581` images are `100x100` crops; `56` images are higher-resolution (`320x378` up to `1836x2032`).
- **Exact MD5 Duplicates Removed**: `13` duplicate files removed (`7` in `X`, `6` in `V`), leaving **`12,624` unique images**.
- **Hand Modes**: ISL alphabet includes both **one-handed** signs (`C, I, L, O, U, V`) and **two-handed** signs (`A, B, D, E, F, G, H, J, K, M, N, P, Q, R, S, T, W, X, Y, Z`).
- **Temporal Sequences**: None. All samples are static images; therefore dynamic motion signs and continuous sentences are out of scope.

## 3. Leakage-Free Group Splitting

Because the repository README notes `"486 processed and augmented images per class"` (containing rotated/shifted/burst variants of base photos), random image-level splitting would leak near-identical augmented variants across train and test sets.

In `ml/prepare_dataset.py`:
1. Exact MD5 duplicates are removed per class.
2. Within each class, normalized `16x16` RGB vectors are clustered via `AgglomerativeClustering(metric="cosine", linkage="average", distance_threshold=0.015)` (`46` to `142` clusters per class).
3. `StratifiedGroupKFold(n_splits=7)` assigns whole clusters into:
   - **Train**: `9,126` images (`~72.3%`)
   - **Validation**: `1,633` images (`~12.9%`)
   - **Test**: `1,865` images (`~14.8%`)
4. Zero cluster overlap and zero MD5 overlap are asserted across all three splits.
