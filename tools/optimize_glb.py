"""
Bola.glb ni telefon uchun yengillashtiradi: geometriya, skelet, materiallar va animatsiyalar
bayt-bayt o'zgarmaydi; faqat teksturalar kichraytiriladi va qayta siqiladi.

  python3 tools/optimize_glb.py Bola.glb assets/models/bola.glb --max 1024
"""
import argparse, io, json, struct
from PIL import Image

def read_glb(path):
    d = open(path, 'rb').read()
    magic, ver, length = struct.unpack('<4sII', d[:12])
    assert magic == b'glTF' and ver == 2, 'GLB 2.0 emas'
    off, chunks = 12, {}
    while off < length:
        clen, ctype = struct.unpack('<I4s', d[off:off + 8]); chunks[ctype] = d[off + 8:off + 8 + clen]; off += 8 + clen
    return json.loads(chunks[b'JSON']), chunks.get(b'BIN\x00', b'')

def write_glb(path, gltf, views):
    blob, offs = bytearray(), []
    for v in views:
        offs.append(len(blob)); blob += v; blob += b'\0' * (-len(blob) % 4)
    for bv, o, v in zip(gltf['bufferViews'], offs, views):
        bv['byteOffset'] = o; bv['byteLength'] = len(v)
    gltf['buffers'][0]['byteLength'] = len(blob)
    js = json.dumps(gltf, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    out = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\x00') + bytes(blob)
    open(path, 'wb').write(out)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--max', type=int, default=1024)
    a = ap.parse_args()
    gltf, BIN = read_glb(a.src)
    views = [BIN[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']] for bv in gltf['bufferViews']]
    # Qaysi rasm qaysi vazifada: rang (JPEG bo'lishi mumkin) yoki normal/rough (PNG qoladi)
    role = {}
    for m in gltf.get('materials', []):
        pbr = m.get('pbrMetallicRoughness', {})
        for key, r in (('baseColorTexture', 'color'), ('metallicRoughnessTexture', 'data')):
            if key in pbr: role[gltf['textures'][pbr[key]['index']]['source']] = r
        for key in ('normalTexture', 'occlusionTexture', 'emissiveTexture'):
            if key in m: role[gltf['textures'][m[key]['index']]['source']] = 'data' if key != 'emissiveTexture' else 'color'
    for i, im in enumerate(gltf.get('images', [])):
        v = im['bufferView']; I = Image.open(io.BytesIO(views[v])); I.load()
        w, h = I.size; k = min(1, a.max / max(w, h)); size = (max(1, round(w * k)), max(1, round(h * k)))
        if size != (w, h): I = I.resize(size, Image.LANCZOS)
        buf = io.BytesIO(); alpha = I.mode in ('RGBA', 'LA', 'P')
        if role.get(i) == 'color' and not alpha:
            I.convert('RGB').save(buf, 'JPEG', quality=90, optimize=True, subsampling=0); im['mimeType'] = 'image/jpeg'
        else:
            I.save(buf, 'PNG', optimize=True); im['mimeType'] = 'image/png'
        print(f"  {im.get('name', i)}: {w}x{h} -> {size[0]}x{size[1]} {im['mimeType']} {len(views[v]) // 1024} KB -> {len(buf.getvalue()) // 1024} KB")
        views[v] = buf.getvalue()
    gltf.setdefault('asset', {})['extras'] = {'optimized': f'textures <= {a.max}px'}
    write_glb(a.dst, gltf, views)

if __name__ == '__main__':
    main()
