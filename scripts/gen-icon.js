// Generates the app icon set from assets/logo-source.png.
// Run: node scripts/gen-icon.js
const path = require('path');
const sharp = require('sharp');

const assets = path.join(__dirname, '..', 'assets');
const source = path.join(assets, 'logo-source.png');
const homeSource = path.join(assets, 'logo-home-source.png');
const transparent = { r: 0, g: 0, b: 0, alpha: 0 };

// The source art is two-tone: a purple field and a gold moon. Every pixel is
// remapped onto the Nightshade pair (green-black field, chartreuse moon) by
// where it sits between the two source colours, so anti-aliased edges survive.
const SOURCE_DARK = [29, 7, 55];
const SOURCE_LIGHT = [253, 212, 138];
const FIELD = [21, 34, 27]; // #15221b
const MOON = [201, 229, 132]; // #c9e584
const fieldHex = '#15221b';

function mix(a, b, t) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t));
}

// clear: true leaves the field transparent and keeps only the moon art, so
// the adaptive icon's own background shows through without a visible box.
async function recoloredSource({ clear = false } = {}) {
  const { data, info } = await sharp(source)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const axis = SOURCE_LIGHT.map((v, i) => v - SOURCE_DARK[i]);
  const len2 = axis.reduce((sum, v) => sum + v * v, 0);
  for (let o = 0; o < data.length; o += 4) {
    let t = 0;
    for (let i = 0; i < 3; i++) t += (data[o + i] - SOURCE_DARK[i]) * axis[i];
    t = Math.max(0, Math.min(1, t / len2));
    const [r, g, b] = mix(FIELD, MOON, t);
    data[o] = r;
    data[o + 1] = g;
    data[o + 2] = b;
    if (clear) {
      data[o] = MOON[0];
      data[o + 1] = MOON[1];
      data[o + 2] = MOON[2];
      data[o + 3] = Math.round(t * 255);
    }
  }
  return sharp(data, { raw: info }).png().toBuffer();
}

let art;
let clearArt;

function backgroundSvg() {
  return Buffer.from(`
    <svg width="1024" height="1024" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="bg" cx="50%" cy="42%" r="78%">
          <stop offset="0%" stop-color="#1f3128" />
          <stop offset="58%" stop-color="#121c17" />
          <stop offset="100%" stop-color="#080d0a" />
        </radialGradient>
      </defs>
      <rect width="1024" height="1024" fill="url(#bg)" />
    </svg>`);
}

async function renderSquare(size, file) {
  await sharp(art)
    .resize(size, size, { fit: 'cover', position: 'center' })
    .flatten({ background: fieldHex })
    .png()
    .toFile(path.join(assets, file));
  console.log('wrote', file);
}

async function containedBuffer(size, innerSize, input = art) {
  const image = await sharp(input)
    .resize(innerSize, innerSize, { fit: 'contain', position: 'center' })
    .png()
    .toBuffer();

  return sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: transparent,
    },
  })
    .composite([
      {
        input: image,
        left: Math.round((size - innerSize) / 2),
        top: Math.round((size - innerSize) / 2),
      },
    ])
    .png()
    .toBuffer();
}

async function renderContained(size, innerSize, file, input) {
  await sharp(await containedBuffer(size, innerSize, input))
    .png()
    .toFile(path.join(assets, file));
  console.log('wrote', file);
}

async function monochromeMask() {
  const padded = await containedBuffer(1024, 850);
  return sharp(padded)
    .flatten({ background: '#000000' })
    .greyscale()
    .threshold(96)
    .png()
    .toBuffer();
}

async function renderMonochrome(file, fill = '#ffffff') {
  const mask = await monochromeMask();
  await sharp({
    create: {
      width: 1024,
      height: 1024,
      channels: 3,
      background: fill,
    },
  })
    .joinChannel(mask)
    .png()
    .toFile(path.join(assets, file));
  console.log('wrote', file);
}

async function renderHomeLogo(file) {
  const size = 1024;
  const { data, info } = await sharp(homeSource)
    .resize(size, size, { fit: 'cover', position: 'center' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const output = Buffer.alloc(size * size * 4);

  for (let pixel = 0; pixel < info.width * info.height; pixel += 1) {
    const inputOffset = pixel * info.channels;
    const outputOffset = pixel * 4;
    const r = data[inputOffset];
    const g = data[inputOffset + 1];
    const b = data[inputOffset + 2];
    const a = data[inputOffset + 3];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
    const isNeutralBackground = max > 205 && max - min < 28;
    const isMoon = a > 0 && r > 175 && g > 125 && b < 230 && r - b > 22;

    if (a < 16 || isNeutralBackground) {
      continue;
    }

    if (isMoon) {
      output[outputOffset] = MOON[0];
      output[outputOffset + 1] = MOON[1];
      output[outputOffset + 2] = MOON[2];
      output[outputOffset + 3] = a;
    } else {
      const alpha = Math.max(0, Math.min(255, Math.round((235 - luminance) * 1.45)));
      if (alpha === 0) continue;
      output[outputOffset] = 12;
      output[outputOffset + 1] = 18;
      output[outputOffset + 2] = 16;
      output[outputOffset + 3] = alpha;
    }
  }

  await sharp(output, {
    raw: {
      width: size,
      height: size,
      channels: 4,
    },
  })
    .png()
    .toFile(path.join(assets, file));
  console.log('wrote', file);
}

(async () => {
  art = await recoloredSource();
  clearArt = await recoloredSource({ clear: true });

  // Main app icon, web favicon, and in-app logo use the final supplied design.
  await renderSquare(1024, 'icon.png');
  await renderSquare(1024, 'logo.png');
  await renderSquare(1024, 'splash-icon.png');
  await renderSquare(196, 'favicon.png');

  // Adaptive icon: dark field behind a safe-zone foreground.
  await sharp(backgroundSvg())
    .png()
    .toFile(path.join(assets, 'android-icon-background.png'));
  console.log('wrote', 'android-icon-background.png');
  await renderContained(1024, 850, 'android-icon-foreground.png', clearArt);

  // Android themed icon: alpha mask from the bright moon and music trail.
  await renderMonochrome('android-icon-monochrome.png');
  // Home screen version: chartreuse moon with dark silhouette and music trail.
  await renderHomeLogo('logo-monochrome-inverted.png');
})();
