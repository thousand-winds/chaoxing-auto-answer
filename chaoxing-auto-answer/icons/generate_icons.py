import struct
import zlib

def create_png(width, height, color):
    def chunk(chunk_type, data):
        c = chunk_type + data
        crc = struct.pack('>I', zlib.crc32(c) & 0xffffffff)
        return struct.pack('>I', len(data)) + c + crc

    signature = b'\x89PNG\r\n\x1a\n'
    ihdr = chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0))

    raw = b''
    for y in range(height):
        raw += b'\x00'
        for x in range(width):
            cx = x - width // 2
            cy = y - height // 2
            r = min(width, height) // 2 - 2
            if cx * cx + cy * cy <= r * r:
                raw += bytes(color)
            else:
                raw += b'\x00\x00\x00\x00'

    idat = chunk(b'IDAT', zlib.compress(raw))
    iend = chunk(b'IEND', b'')
    return signature + ihdr + idat + iend


def create_icon_with_text(size, bg_color, text_color, text):
    """Create a simple PNG with text"""
    signature = b'\x89PNG\r\n\x1a\n'
    ihdr = struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)
    ihdr = b'IHDR' + ihdr
    ihdr_crc = struct.pack('>I', zlib.crc32(ihdr) & 0xffffffff)
    ihdr = struct.pack('>I', len(ihdr) - 4) + ihdr + ihdr_crc

    raw = b''
    for y in range(size):
        raw += b'\x00'
        for x in range(size):
            if (x + y) % 8 < 3:
                raw += bytes(bg_color)
            else:
                raw += bytes([230, 230, 250, 255])

    idat_data = zlib.compress(raw)
    idat = b'IDAT' + idat_data
    idat_crc = struct.pack('>I', zlib.crc32(idat) & 0xffffffff)
    idat = struct.pack('>I', len(idat_data)) + idat + idat_crc

    iend = struct.pack('>I', 0) + b'IEND' + struct.pack('>I', zlib.crc32(b'IEND') & 0xffffffff)
    return signature + ihdr + idat + iend


purple = [102, 126, 234, 255]
light_bg = [230, 230, 250, 255]

for size in [16, 48, 128]:
    data = create_png(size, size, purple)
    with open(f'icon{size}.png', 'wb') as f:
        f.write(data)

print("Icons generated: icon16.png, icon48.png, icon128.png")
