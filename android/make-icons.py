#!/usr/bin/env python3
"""Ilova belgisi: android/icon-source.jpg (foydalanuvchi rasmi) dan Android va veb belgilarini yasaydi.

  python3 android/make-icons.py

- res/mipmap-*/ic_launcher.png      — eski Android (7.x) uchun: dumaloq belgi, burchaklari shaffof
- res/mipmap-*/ic_launcher_fg.png   — Android 8+ moslashuvchan belgining old qatlami (108dp, xavfsiz doira ichida)
- assets/icons/icon-192.png, icon-512.png, icon-maskable-512.png — veb-ilova (PWA) belgilari
"""
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'icon-source.jpg')
DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}


def round_icon(src, size):
    """Rasm butun doira bo'lib turadi: doiradan tashqarisi shaffof (silliq chekka)"""
    k = 4                                   # chekkani silliqlash uchun katta o'lchamda chizamiz
    big = src.resize((size * k, size * k), Image.LANCZOS).convert('RGBA')
    mask = Image.new('L', big.size, 0)
    ImageDraw.Draw(mask).ellipse((1, 1, size * k - 2, size * k - 2), fill=255)
    big.putalpha(mask)
    return big.resize((size, size), Image.LANCZOS)


def foreground(src, dp_scale):
    """Moslashuvchan belgining old qatlami: 108dp maydon, rasm 70dp doira (ko'rinadigan 72dp ichida)"""
    canvas = int(round(108 * dp_scale)); art = int(round(70 * dp_scale))
    out = Image.new('RGBA', (canvas, canvas), (0, 0, 0, 0))
    ic = round_icon(src, art)
    out.paste(ic, ((canvas - art) // 2, (canvas - art) // 2), ic)
    return out


def main():
    src = Image.open(SRC).convert('RGB')
    for name, d in DENS.items():
        folder = os.path.join(ROOT, 'res', f'mipmap-{name}'); os.makedirs(folder, exist_ok=True)
        round_icon(src, int(round(48 * d))).save(os.path.join(folder, 'ic_launcher.png'), optimize=True)
        foreground(src, d).save(os.path.join(folder, 'ic_launcher_fg.png'), optimize=True)
    web = os.path.join(ROOT, '..', 'assets', 'icons')
    round_icon(src, 192).save(os.path.join(web, 'icon-192.png'), optimize=True)
    round_icon(src, 512).save(os.path.join(web, 'icon-512.png'), optimize=True)
    m = Image.new('RGBA', (512, 512), (0, 0, 0, 255))        # "maskable": xavfsiz zona — markaziy 80 %
    ic = round_icon(src, 410); m.paste(ic, (51, 51), ic); m.convert('RGB').save(os.path.join(web, 'icon-maskable-512.png'), optimize=True)
    print('belgilar tayyor')


if __name__ == '__main__':
    main()
