const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const outDir = path.join(__dirname, '..', 'build');
const sizes = [16, 24, 32, 48, 64, 128, 256];

function hexToRgb(hex) {
  const value = hex.replace('#', '');
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16)
  };
}

function mix(a, b, amount) {
  return Math.round(a + (b - a) * amount);
}

function setPixel(pixels, width, x, y, color) {
  if (x < 0 || y < 0 || x >= width || y >= width) {
    return;
  }

  const index = (y * width + x) * 4;
  const alpha = color.a / 255;
  const inverse = 1 - alpha;

  pixels[index] = Math.round(color.r * alpha + pixels[index] * inverse);
  pixels[index + 1] = Math.round(color.g * alpha + pixels[index + 1] * inverse);
  pixels[index + 2] = Math.round(color.b * alpha + pixels[index + 2] * inverse);
  pixels[index + 3] = Math.min(255, Math.round(color.a + pixels[index + 3] * inverse));
}

function fillRect(pixels, size, x, y, width, height, color) {
  const startX = Math.max(0, Math.floor(x));
  const startY = Math.max(0, Math.floor(y));
  const endX = Math.min(size, Math.ceil(x + width));
  const endY = Math.min(size, Math.ceil(y + height));

  for (let py = startY; py < endY; py += 1) {
    for (let px = startX; px < endX; px += 1) {
      setPixel(pixels, size, px, py, color);
    }
  }
}

function fillRoundedRect(pixels, size, x, y, width, height, radius, color) {
  const startX = Math.max(0, Math.floor(x));
  const startY = Math.max(0, Math.floor(y));
  const endX = Math.min(size, Math.ceil(x + width));
  const endY = Math.min(size, Math.ceil(y + height));
  const right = x + width;
  const bottom = y + height;

  for (let py = startY; py < endY; py += 1) {
    for (let px = startX; px < endX; px += 1) {
      const cx = px + 0.5;
      const cy = py + 0.5;
      const dx = Math.max(x + radius - cx, 0, cx - (right - radius));
      const dy = Math.max(y + radius - cy, 0, cy - (bottom - radius));

      if (dx * dx + dy * dy <= radius * radius) {
        setPixel(pixels, size, px, py, color);
      }
    }
  }
}

function drawLine(pixels, size, x1, y1, x2, y2, thickness, color) {
  const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) * 2;

  for (let step = 0; step <= steps; step += 1) {
    const amount = steps === 0 ? 0 : step / steps;
    const x = x1 + (x2 - x1) * amount;
    const y = y1 + (y2 - y1) * amount;
    fillRoundedRect(pixels, size, x - thickness / 2, y - thickness / 2, thickness, thickness, thickness / 2, color);
  }
}

function drawDocument(pixels, size, x, y, width, height, accent, diffColor) {
  const radius = size * 0.035;
  fillRoundedRect(pixels, size, x + size * 0.015, y + size * 0.02, width, height, radius, {
    r: 0,
    g: 0,
    b: 0,
    a: 45
  });
  fillRoundedRect(pixels, size, x, y, width, height, radius, {
    r: 248,
    g: 250,
    b: 252,
    a: 255
  });
  fillRect(pixels, size, x + width * 0.12, y + height * 0.13, width * 0.76, height * 0.07, accent);

  const lineColor = { r: 143, g: 156, b: 174, a: 230 };
  fillRoundedRect(pixels, size, x + width * 0.13, y + height * 0.31, width * 0.72, height * 0.045, size * 0.012, lineColor);
  fillRoundedRect(pixels, size, x + width * 0.13, y + height * 0.45, width * 0.58, height * 0.045, size * 0.012, lineColor);
  fillRoundedRect(pixels, size, x + width * 0.13, y + height * 0.59, width * 0.68, height * 0.045, size * 0.012, lineColor);
  fillRoundedRect(pixels, size, x + width * 0.13, y + height * 0.74, width * 0.46, height * 0.07, size * 0.012, diffColor);
}

function renderIcon(size) {
  const scale = size < 128 ? 4 : 2;
  const canvasSize = size * scale;
  const pixels = Buffer.alloc(canvasSize * canvasSize * 4);
  const navy = hexToRgb('#172033');
  const blue = hexToRgb('#2357c6');

  for (let y = 0; y < canvasSize; y += 1) {
    for (let x = 0; x < canvasSize; x += 1) {
      const amount = (x + y) / (canvasSize * 2);
      const index = (y * canvasSize + x) * 4;
      pixels[index] = mix(navy.r, blue.r, amount);
      pixels[index + 1] = mix(navy.g, blue.g, amount);
      pixels[index + 2] = mix(navy.b, blue.b, amount);
      pixels[index + 3] = 0;
    }
  }

  const background = Buffer.alloc(canvasSize * canvasSize * 4);

  for (let y = 0; y < canvasSize; y += 1) {
    for (let x = 0; x < canvasSize; x += 1) {
      const amount = (x + y) / (canvasSize * 2);
      fillRect(background, canvasSize, x, y, 1, 1, {
        r: mix(navy.r, blue.r, amount),
        g: mix(navy.g, blue.g, amount),
        b: mix(navy.b, blue.b, amount),
        a: 255
      });
    }
  }

  pixels.fill(0);
  const bg = Buffer.alloc(canvasSize * canvasSize * 4);

  for (let y = 0; y < canvasSize; y += 1) {
    for (let x = 0; x < canvasSize; x += 1) {
      const amount = (x + y) / (canvasSize * 2);
      const index = (y * canvasSize + x) * 4;
      bg[index] = mix(navy.r, blue.r, amount);
      bg[index + 1] = mix(navy.g, blue.g, amount);
      bg[index + 2] = mix(navy.b, blue.b, amount);
      bg[index + 3] = 255;
    }
  }

  fillRoundedRect(pixels, canvasSize, canvasSize * 0.06, canvasSize * 0.06, canvasSize * 0.88, canvasSize * 0.88, canvasSize * 0.18, {
    r: 13,
    g: 19,
    b: 31,
    a: 255
  });

  for (let y = 0; y < canvasSize; y += 1) {
    for (let x = 0; x < canvasSize; x += 1) {
      const index = (y * canvasSize + x) * 4;
      if (pixels[index + 3] > 0) {
        const amount = (x + y) / (canvasSize * 2);
        pixels[index] = mix(23, 35, amount);
        pixels[index + 1] = mix(32, 87, amount);
        pixels[index + 2] = mix(51, 198, amount);
      }
    }
  }

  drawDocument(
    pixels,
    canvasSize,
    canvasSize * 0.18,
    canvasSize * 0.2,
    canvasSize * 0.28,
    canvasSize * 0.56,
    { r: 184, g: 35, b: 46, a: 255 },
    { r: 255, g: 195, b: 96, a: 255 }
  );
  drawDocument(
    pixels,
    canvasSize,
    canvasSize * 0.54,
    canvasSize * 0.2,
    canvasSize * 0.28,
    canvasSize * 0.56,
    { r: 31, g: 122, b: 77, a: 255 },
    { r: 111, g: 219, b: 147, a: 255 }
  );

  drawLine(
    pixels,
    canvasSize,
    canvasSize * 0.5,
    canvasSize * 0.24,
    canvasSize * 0.5,
    canvasSize * 0.72,
    canvasSize * 0.026,
    { r: 255, g: 255, b: 255, a: 190 }
  );

  return scale === 1 ? pixels : downsample(pixels, canvasSize, size, scale);
}

function downsample(source, sourceSize, targetSize, scale) {
  const target = Buffer.alloc(targetSize * targetSize * 4);

  for (let y = 0; y < targetSize; y += 1) {
    for (let x = 0; x < targetSize; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      for (let sy = 0; sy < scale; sy += 1) {
        for (let sx = 0; sx < scale; sx += 1) {
          const sourceIndex = ((y * scale + sy) * sourceSize + x * scale + sx) * 4;
          r += source[sourceIndex];
          g += source[sourceIndex + 1];
          b += source[sourceIndex + 2];
          a += source[sourceIndex + 3];
        }
      }

      const count = scale * scale;
      const targetIndex = (y * targetSize + x) * 4;
      target[targetIndex] = Math.round(r / count);
      target[targetIndex + 1] = Math.round(g / count);
      target[targetIndex + 2] = Math.round(b / count);
      target[targetIndex + 3] = Math.round(a / count);
    }
  }

  return target;
}

const crcTable = new Uint32Array(256).map((_value, index) => {
  let crc = index;

  for (let bit = 0; bit < 8; bit += 1) {
    crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }

  return crc >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;

  for (const byte of buffer) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }

  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, payload) {
  const typeBuffer = Buffer.from(type);
  const output = Buffer.alloc(12 + payload.length);
  output.writeUInt32BE(payload.length, 0);
  typeBuffer.copy(output, 4);
  payload.copy(output, 8);
  output.writeUInt32BE(crc32(Buffer.concat([typeBuffer, payload])), 8 + payload.length);
  return output;
}

function createPng(size, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  const raw = Buffer.alloc((size * 4 + 1) * size);

  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * size * 4, (y + 1) * size * 4);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function createIco(images) {
  const headerSize = 6 + images.length * 16;
  const output = Buffer.alloc(headerSize + images.reduce((total, image) => total + image.buffer.length, 0));
  let offset = headerSize;

  output.writeUInt16LE(0, 0);
  output.writeUInt16LE(1, 2);
  output.writeUInt16LE(images.length, 4);

  images.forEach((image, index) => {
    const entry = 6 + index * 16;
    output[entry] = image.size === 256 ? 0 : image.size;
    output[entry + 1] = image.size === 256 ? 0 : image.size;
    output[entry + 2] = 0;
    output[entry + 3] = 0;
    output.writeUInt16LE(1, entry + 4);
    output.writeUInt16LE(32, entry + 6);
    output.writeUInt32LE(image.buffer.length, entry + 8);
    output.writeUInt32LE(offset, entry + 12);
    image.buffer.copy(output, offset);
    offset += image.buffer.length;
  });

  return output;
}

fs.mkdirSync(outDir, { recursive: true });

const pngs = sizes.map((size) => {
  const buffer = createPng(size, renderIcon(size));
  fs.writeFileSync(path.join(outDir, `icon-${size}.png`), buffer);
  return { size, buffer };
});

fs.writeFileSync(path.join(outDir, 'icon.png'), pngs[pngs.length - 1].buffer);
fs.writeFileSync(path.join(outDir, 'icon.ico'), createIco(pngs));

console.log(`Generated ${path.join(outDir, 'icon.ico')}`);
