"""تولید آیکونهای PNG مورد نیاز manifest (فقط هنگام تغییر طراحی لازم است)."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / "icons"
OUT.mkdir(parents=True, exist_ok=True)

SIZE = 512
image = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
draw = ImageDraw.Draw(image)

# postbackground gradient
for y in range(SIZE):
    t = y / (SIZE - 1)
    color = (
        int(79 + (139 - 79) * t),
        int(70 + (92 - 70) * t),
        int(229 + (246 - 229) * t),
        255,
    )
    draw.line((0, y, SIZE, y), fill=color)

mask = Image.new("L", (SIZE, SIZE), 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, SIZE - 1, SIZE - 1), radius=112, fill=255)
image.putalpha(mask)

# star چهارپر
cx, cy = 256, 236
r_outer, r_inner = 168, 42
points = []
for i in range(8):
    angle = -3.14159 / 2 + i * 3.14159 / 4
    radius = r_outer if i % 2 == 0 else r_inner
    points.append((cx + radius * __import__("math").cos(angle), cy + radius * __import__("math").sin(angle)))
draw.polygon(points, fill=(255, 255, 255, 245))

# نقطه کوچک کنار ستاره
draw.ellipse((352, 330, 404, 382), fill=(255, 255, 255, 230))

for size in (16, 32, 48, 128):
    image.resize((size, size), Image.Resampling.LANCZOS).save(OUT / f"icon{size}.png")

print("icons written to", OUT)
