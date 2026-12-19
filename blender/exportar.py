"""Convierte los renders finales (blender/out/*.png) en las láminas del sitio (assets/laminas/*.jpg).

Uso: python3 blender/exportar.py
Next.js genera después las variantes WebP/AVIF por tamaño de pantalla.
"""
import os
from PIL import Image, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "blender", "out")
DST = os.path.join(ROOT, "assets", "laminas")
os.makedirs(DST, exist_ok=True)

for name in sorted(os.listdir(SRC)):
    if not name.endswith(".png") or name.endswith("_preview.png"):
        continue
    im = Image.open(os.path.join(SRC, name)).convert("RGB")
    im = ImageEnhance.Contrast(im).enhance(1.04)
    out = os.path.join(DST, name.replace(".png", ".jpg"))
    im.save(out, "JPEG", quality=86, optimize=True, progressive=True, subsampling="4:2:0")
    print(f"{out}  {os.path.getsize(out) // 1024} KB")
