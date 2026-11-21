from PIL import Image, ImageDraw

S = 1024
img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
for y in range(S):
    t = y / S
    r = int(11 + 14 * t)
    g = int(16 + 30 * t)
    b = int(25 + 45 * t)
    d.line([(0, y), (S, y)], fill=(r, g, b, 255))

mask = Image.new('L', (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=220, fill=255)
img.putalpha(mask)
d = ImageDraw.Draw(img)

for i in range(1, 4):
    y = int(S * (0.22 + 0.18 * i))
    d.line([(S * 0.13, y), (S * 0.87, y)], fill=(255, 255, 255, 16), width=6)

# green price line
pts = [(150, 760), (300, 660), (430, 700), (580, 470), (700, 540), (860, 300)]
d.line(pts, fill=(34, 197, 94, 255), width=46, joint='curve')
for x, y in pts:
    d.ellipse([x - 16, y - 16, x + 16, y + 16], fill=(34, 197, 94, 255))

# blue measured target line
d.line([(110, 400), (914, 400)], fill=(79, 156, 249, 255), width=22)
d.line([(110, 330), (110, 400)], fill=(79, 156, 249, 160), width=14)
d.line([(914, 400), (914, 330)], fill=(79, 156, 249, 160), width=14)

# amber marker
cx, cy = 580, 470
d.ellipse([cx - 54, cy - 54, cx + 54, cy + 54], fill=(245, 158, 11, 255), outline=(9, 12, 18, 255), width=8)
d.ellipse([cx - 18, cy - 18, cx + 18, cy + 18], fill=(255, 255, 255, 235))

out = 'src-tauri/icons'
import os
os.makedirs(out, exist_ok=True)
img.save(f'{out}/icon.png', 'PNG')
img.resize((512, 512), Image.LANCZOS).save(f'{out}/128x128@2x.png', 'PNG')
img.resize((128, 128), Image.LANCZOS).save(f'{out}/128x128.png', 'PNG')
img.resize((32, 32), Image.LANCZOS).save(f'{out}/32x32.png', 'PNG')
img.resize((64, 64), Image.LANCZOS).save(f'{out}/64x64.png', 'PNG')
img.save(f'{out}/icon.ico', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
# macOS 的 icon.icns 由 Tauri CLI 生成（PIL 不写 icns）：
#   npx tauri icon src-tauri/icons/icon.png
print('icons written')
