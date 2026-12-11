from PIL import Image, ImageDraw, ImageFont
from pathlib import Path

src = Path(r"c:\Users\izyan\AppData\Local\Temp\cursor\screenshots")
out_dir = Path(r"c:\Users\izyan\CTF\Bounty Things\apps\web\public")
out_dir.mkdir(parents=True, exist_ok=True)

shots = [
    ("01-overview.png", "Overview"),
    ("02-marketplace.png", "Marketplace"),
    ("03-create.png", "Post a task"),
    ("04-workspace.png", "Workspace"),
    ("05-activity.png", "Activity"),
    ("06-docs.png", "How it works"),
    ("07-messages.png", "Messages"),
    ("08-task-detail.png", "Task detail"),
]

cols, rows = 4, 2
thumb_w, thumb_h = 720, 450
gap = 18
label_h = 36
pad = 28
title_h = 64

canvas_w = pad * 2 + cols * thumb_w + (cols - 1) * gap
canvas_h = pad * 2 + title_h + rows * (thumb_h + label_h) + (rows - 1) * gap
canvas = Image.new("RGB", (canvas_w, canvas_h), "#050a08")
draw = ImageDraw.Draw(canvas)

try:
    title_font = ImageFont.truetype("arial.ttf", 28)
    label_font = ImageFont.truetype("arial.ttf", 16)
except OSError:
    title_font = ImageFont.load_default()
    label_font = title_font

draw.text((pad, pad // 2 + 8), "Taskrypt — web app collage", fill="#e8fff3", font=title_font)
draw.text((pad + 420, pad // 2 + 16), "localhost:3001 · Sep 17, 2026", fill="#6d7f76", font=label_font)

for i, (name, label) in enumerate(shots):
    path = src / name
    img = Image.open(path).convert("RGB")
    tw, th = img.size
    target_ratio = thumb_w / thumb_h
    ratio = tw / th
    if ratio > target_ratio:
        new_w = int(th * target_ratio)
        left = (tw - new_w) // 2
        img = img.crop((left, 0, left + new_w, th))
    else:
        new_h = int(tw / target_ratio)
        top = max(0, (th - new_h) // 2)
        img = img.crop((0, top, tw, top + new_h))
    img = img.resize((thumb_w, thumb_h), Image.Resampling.LANCZOS)

    r, c = divmod(i, cols)
    x = pad + c * (thumb_w + gap)
    y = pad + title_h + r * (thumb_h + label_h + gap)

    draw.rectangle([x - 2, y - 2, x + thumb_w + 1, y + thumb_h + 1], outline="#234838")
    canvas.paste(img, (x, y))
    draw.text((x, y + thumb_h + 10), label, fill="#9aa9a3", font=label_font)

out_path = out_dir / "taskrypt-web-collage.png"
canvas.save(out_path, "PNG", optimize=True)

shots_dir = out_dir / "collage-shots"
shots_dir.mkdir(exist_ok=True)
for name, _ in shots:
    Image.open(src / name).save(shots_dir / name)

print(out_path)
print(canvas.size, out_path.stat().st_size)
