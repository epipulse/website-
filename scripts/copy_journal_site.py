"""Quarto post-render step for the journal: copy jeaph/_site into docs/jeaph (GitHub Pages)."""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
src, dst = ROOT / "jeaph" / "_site", ROOT / "docs" / "jeaph"
if (src / "index.html").exists():
    shutil.rmtree(dst, ignore_errors=True)
    shutil.copytree(src, dst)
    print(f"Copied journal site to {dst.relative_to(ROOT)}")
