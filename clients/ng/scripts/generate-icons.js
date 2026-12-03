const { Buffer } = require('node:buffer');
const { readFile, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { chromium } = require('playwright');

const src = join(__dirname, '../projects/mine-sweeper/src');

// ICO directory entries can point directly to PNG frames.
function favicon(frames) {
  const header = Buffer.alloc(6 + frames.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(frames.length, 4);
  let offset = header.length;
  for (const [i, { size, png }] of frames.entries()) {
    const entry = 6 + i * 16;
    header[entry] = header[entry + 1] = size;
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  }
  return Buffer.concat([header, ...frames.map(({ png }) => png)]);
}

async function generate() {
  const svg = await readFile(join(__dirname, 'app-icon.svg'), 'utf8');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    async function render(size, variant) {
      await page.setContent('<body style="margin:0">' + svg + '</body>');
      await page.locator('svg').evaluate(
        (root, { size, variant }) => {
          root.style.cssText = `display:block;width:${size}px;height:${size}px`;
          if (variant === 'maskable') {
            // The farthest flag corner is 35 units from center. Keep it within 0.4 × 64.
            root
              .querySelector('#emblem')
              .setAttribute('transform', 'translate(32 32) scale(.72) translate(-32 -32)');
            root.querySelector('#meadow').setAttribute('transform', 'translate(0 -5)');
          } else if (variant === 'any') {
            root.style.borderRadius = '20%';
            root.style.overflow = 'hidden';
          } else if (variant === 'favicon') {
            const art = root.querySelector(size === 16 ? '#small' : '#mine');
            art.removeAttribute('transform');
            root.setAttribute('viewBox', size === 16 ? '0 0 16 16' : '-24 -24 48 48');
            root.replaceChildren(root.querySelector('defs'), art);
          }
        },
        { size, variant },
      );
      return page.locator('svg').screenshot({ omitBackground: true });
    }

    for (const [name, variant, sizes] of [
      ['apple-touch-icon', 'apple', [152, 167, 180]],
      ['minesweeper', 'any', [192, 512]],
      ['minesweeper-maskable', 'maskable', [192, 512]],
    ]) {
      for (const size of sizes) {
        await writeFile(
          join(src, 'assets/icons', `${name}-${size}.png`),
          await render(size, variant),
        );
      }
    }
    const frames = [];
    for (const size of [16, 32, 48]) {
      frames.push({ size, png: await render(size, 'favicon') });
    }
    await writeFile(join(src, 'favicon.ico'), favicon(frames));
  } finally {
    await browser.close();
  }
}

generate().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
