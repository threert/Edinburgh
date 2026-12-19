"""Build the enamel fascias and hanging signs from live type.

Usage: python lettering.py FONT_DIR   (Pillow 13, font files pinned below)
The atlas is checked in. This is an optional art tool, not a build dependency.
"""
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont

# https://github.com/google/fonts/tree/main/ofl/{cinzel,ebgaramond}
# Download {family}[wght].ttf as {family}.ttf. See notices/fonts for OFL.
DIGESTS = {
    'Cinzel': 'f4d83d34d1f6c741193e4acf4b3dff9531e5a67b6aa65228d00a7db72a4e0f34',
    'EBGaramond': 'ef9512f92f6d579e5dc75af59a5a4b1b8b47d2eda89e00b954d44520e5369027',
    'EBGaramond-Italic': 'bba2c4499c93c9612b90b9825d32b07da52fce2fe57562a1eb6b833553f93c4e',
}

# Invented names for the shops. Columns specify fascia, projecting sign,
# enamel, lettering and typeface. The last rows serve the uphill arcade.
BOARDS = [
    ('MUIR  &  SON', 'MUIR', '312223', 'f5d7a0', 0),
    ('THE  SALTIRE', 'Saltire', '136789', 'faf2cf', 0),
    ('Firth & Fable', 'BOOKS', '74332a', 'ffe1b1', 2),
    ('BLACKTHORN', 'TEAS', '16443e', 'f7d393', 1),
    ('A.  MELROSE', 'TWEED', '212a39', 'ece6cd', 0),
    ('BRAE   HOUSE', 'INN', '75252c', 'edc88a', 1),
    ('The Old Press', 'PRINTS', '26423f', 'eddfb9', 2),
    ('NORTH  WIND', 'GIFTS', '23626b', 'f8e7c6', 0),
    ('W Y N D S', 'CAFÉ', '292929', 'faf0da', 1),
    ('OAK  &  THISTLE', 'O & T', '412627', 'ffdc9a', 0),
    ('STRATH  WOOL', 'WOOL', '1a3b4c', 'faebe3', 1),
    ('The Gilded Pen', 'PENS', '85412c', 'f7deb5', 2),
    ('CALTON  ARTS', 'ART', '1e4d62', 'ffedcb', 0),
    ('ROYAL   MILE', 'MILE', '42222a', 'f3dcab', 0),
    ('H I G H   S T R E E T', 'CLOSE', '182237', 'f6f1e4', 1),
    ('TELEPHONE', 'POST', 'eae2c7', '201715', 1),
]


def build(folder: Path, destination: Path):
    fonts = []
    for name, digest in DIGESTS.items():
        data = (folder / (name + '.ttf')).read_bytes()
        if sha256(data).hexdigest() != digest:
            raise ValueError(f'Unexpected font revision for {name}')
        fonts.append(data)
    img = Image.new('RGB', (1024, 2048))
    draw = ImageDraw.Draw(img)
    for row, (long, short, bg, fg, face) in enumerate(BOARDS):
        top = row * 128
        draw.rectangle((0, top, 1023, top + 127), fill='#' + bg)
        for x, width, word in ((0, 768, long), (768, 256, short)):
            def layout(size):
                f = ImageFont.truetype(BytesIO(fonts[face]), size, layout_engine=ImageFont.Layout.BASIC)
                f.set_variation_by_axes([610 if face != 2 else 570])
                return f, draw.textbbox((0, 0), word, font=f)

            _, (a, b, c, d) = layout(96)
            size = round(96 * min((width - 70) / (c - a), (72 if x else 67) / (d - b)))
            font, (a, b, c, d) = layout(size)
            draw.text((x + (width - c - a) // 2, top + (128 - d - b) // 2), word, font=font, fill='#' + fg)
            draw.rounded_rectangle((x + 10, top + 10, x + width - 11, top + 117), 8, outline='#' + fg, width=2)
            if not x:
                for u in (x + 27, x + width - 27):
                    draw.polygon([(u - 5, top + 64), (u, top + 56), (u + 5, top + 64), (u, top + 72)], fill='#' + fg)
    img.save(destination, quality=94, subsampling=0, optimize=True)


if __name__ == '__main__':
    build(Path(sys.argv[1]), Path(__file__).resolve().parents[2] / 'walk/scene/fronts.jpg')
