import { CellState } from '../../../../../../../shared/models/cell';
import { MinefieldConfig, PresetLevel } from '../../../../../../../shared/models/game';

const numberColors = [
  '',
  '#116fdf',
  '#078050',
  '#d33247',
  '#5132ac',
  '#972435',
  '#007277',
  '#172942',
  '#526683',
];

async function loadImage(name: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = 'assets/' + name;
  await image.decode();
  return image;
}

function panel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  fill: string,
  border: string,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.lineWidth = 2;
  ctx.fillStyle = fill;
  ctx.strokeStyle = border;
  ctx.fill();
  ctx.stroke();
}

function headline(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
): void {
  ctx.font = `1000 ${size}px Nunito, sans-serif`;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#133971';
  ctx.lineWidth = size * 0.1 + 1;
  ctx.strokeText(text, x, y + size * 0.055);
  ctx.strokeText(text, x, y);
  ctx.fillStyle = 'white';
  ctx.fillText(text, x, y);
}

function drawBoard(ctx: CanvasRenderingContext2D, board: MinefieldConfig, centerY: number): void {
  // Draw the entire finished board, including cells outside the zoomed viewport.
  const size = Math.min(298 / board.width, 208 / board.height);
  const width = size * board.width;
  const height = size * board.height;
  ctx.save();
  ctx.translate((360 - width) / 2, centerY - height / 2);
  panel(ctx, -2, -2, width + 4, height + 6, 6, '#18548c', '#103e74');
  ctx.textBaseline = 'middle';
  ctx.font = `1000 ${size * 0.65}px Nunito, sans-serif`;
  board.results.forEach((column, x) => {
    column.forEach((cell, y) => {
      const left = x * size;
      const top = y * size;
      const flag = cell.state === CellState.Flagged;
      ctx.fillStyle = flag ? '#409ffa' : '#e8f4ff';
      ctx.fillRect(left, top, size, size);
      ctx.lineWidth = Math.min(size / 20, 0.55);
      ctx.strokeStyle = flag ? '#1c5da1' : '#b2cde6';
      ctx.strokeRect(left, top, size, size);
      if (flag) {
        ctx.fillText('🚩', left + size / 2, top + size / 2);
      } else if (cell.state === CellState.Revealed && cell.result > 0) {
        ctx.fillStyle = numberColors[cell.result];
        ctx.fillText(String(cell.result), left + size / 2, top + size * 0.55);
      }
    });
  });
  ctx.restore();
}

export async function renderPoster(
  board: MinefieldConfig,
  level: PresetLevel | 'custom',
  seconds: number,
  newBest: boolean,
): Promise<File> {
  const [sky, logo, qr] = await Promise.all([
    loadImage('alpine.webp'),
    loadImage('mine.webp'),
    loadImage('play-qr.png'),
    document.fonts.load('1000 75px Nunito'),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1620;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Use the 360 × 540 design coordinates at triple resolution for the exported PNG.
  ctx.scale(3, 3);
  const scale = Math.max(360 / sky.width, 540 / sky.height);
  ctx.drawImage(
    sky,
    (360 - sky.width * scale) / 2,
    540 - sky.height * scale,
    sky.width * scale,
    sky.height * scale,
  );
  ctx.drawImage(logo, 77, 11, 51, 31);
  ctx.textAlign = 'center';
  headline(ctx, 'Minesweeper', 207, 35, 23);
  const time = [Math.floor(seconds / 60), seconds % 60]
    .map((value) => String(value).padStart(2, '0'))
    .join(':');
  headline(ctx, time, 180, 111, 75);
  const difficulty = level[0].toUpperCase() + level.slice(1);
  ctx.font = '950 16px Nunito, sans-serif';
  ctx.fillStyle = '#113765';
  ctx.fillText(
    `${difficulty}  ·  ${board.width} × ${board.height}  ·  ${board.mineCount} mines`,
    180,
    149,
    328,
  );
  drawBoard(ctx, board, newBest ? 274 : 292);
  if (newBest) {
    panel(ctx, 119, 398, 122, 24, 10, '#ffcc40', '#9b5a06');
    ctx.fillStyle = '#713509';
    ctx.font = '1000 13px Nunito, sans-serif';
    ctx.fillText('🏆  NEW BEST', 180, 415);
  }

  panel(ctx, 16, 439, 328, 86, 16, 'white', '#21598b');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#113765';
  ctx.font = '1000 20px Nunito, sans-serif';
  ctx.fillText('Can you beat my time?', 32, 477, 222);
  ctx.fillStyle = '#3c6594';
  ctx.font = '800 14px Nunito, sans-serif';
  ctx.fillText('Scan to play Minesweeper', 32, 499, 222);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, 265, 445, 74, 74);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG export failed');
  return new File([blob], `minesweeper-${level}-${seconds}s.png`, { type: blob.type });
}
