from PIL import Image, ImageOps
from pathlib import Path

base = Path("data-raw")
ref = Image.open("docs/ui/ui-v1.png")
for name, top in [("hud", 88), ("map", 1018)]:
    left = ref.crop((32, top, 422, top + 844))
    right = Image.open(base / f"m1-{name}-portrait.jpg")
    canvas = Image.new("RGB", (720, 405), "#1b1f24")
    for center, side in [(180, left), (540, right)]:
        image = ImageOps.contain(side, (345, 405), Image.Resampling.LANCZOS)
        canvas.paste(image, (center - image.width // 2, (405 - image.height) // 2))
    canvas.save(f"shots/m1_{name}_portrait.jpg", quality=95)
canvas = Image.new("RGB", (720, 405), "#1b1f24")
for i, name in enumerate(["m1-reference-land.jpg", "m1-hud-landscape.jpg"]):
    img = ImageOps.contain(Image.open(base / name), (360, 405), Image.Resampling.LANCZOS)
    canvas.paste(img, (360 * i, (405 - img.height) // 2))
canvas.save("shots/m1_hud_landscape_compare.jpg", quality=95)
