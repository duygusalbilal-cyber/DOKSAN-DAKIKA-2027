"""OpenFootballBase sürümünden football-data klasörünü günceller.

Kullanım: python scripts/update_football_data.py <açılmış-sürüm-klasörü> [sürüm-etiketi]
Çıkış kodu 0: güncellendi, 3: değişiklik yok.
"""
import hashlib, json, shutil, sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
data = root / "football-data"
release = Path(sys.argv[1])
tag = sys.argv[2] if len(sys.argv) > 2 else ""
manifest = json.loads((release / "manifest.json").read_text(encoding="utf-8"))
source = json.loads((data / "source.json").read_text(encoding="utf-8"))
ratings = json.loads((data / "ratings-source.json").read_text(encoding="utf-8"))

if manifest["generated_at"] <= source["generated_at"] and (not tag or tag == ratings.get("tag")):
    print(f"Değişiklik yok: {manifest['generated_at']}")
    sys.exit(3)

season = next(label for label, item in manifest["seasons"].items() if item.get("status") == "open")


def entry(key):
    files = manifest["seasons"][season]["files"]
    if key in files:
        return files[key]
    if key in manifest["tables"]:
        return manifest["tables"][key]
    raise KeyError(f"Sürümde {key} tablosu yok")


def copy(key):
    item = entry(key)
    src = release / item["path"]
    digest = hashlib.sha256(src.read_bytes()).hexdigest()
    if digest != item["sha256"]:
        raise ValueError(f"{key}: SHA-256 uyuşmuyor")
    shutil.copyfile(src, data / f"{key}.parquet")
    return {"path": item["path"], "sha256": digest, "rows": item["rows"]}


source = {"generated_at": manifest["generated_at"], "files": {key: copy(key) for key in source["files"]}}
ratings = {**ratings, "generated_at": manifest["generated_at"], "files": {key: copy(key) for key in ratings["files"]}}
if tag:
    ratings["tag"] = tag
for name in ("SCHEMA.md",):
    if (release / name).exists():
        shutil.copyfile(release / name, data / name)
(data / "source.json").write_text(json.dumps(source, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
(data / "ratings-source.json").write_text(json.dumps(ratings, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Güncellendi: sezon {season}, veri {manifest['generated_at']} {tag}")
