import { ThemeMode } from '../../domain/settings/AppSettings';
import {
  formatDurationLabel,
  formatPlanSummary,
  formatTimeOfDay,
  formatTimer,
} from '../../domain/workout/services/WorkoutTextFormatter';
import {
  CAPTURE_DIMENSIONS,
  NormalizedCaptureSet,
  WorkoutCaptureOptions,
  WorkoutCaptureViewModel,
} from '../../domain/workout/value-objects/WorkoutCaptureSpec';

interface Palette {
  bg: string;
  glow: string;
  card: string;
  subtle: string;
  track: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentInk: string;
  active: string;
  activeSoft: string;
}

const PALETTES: Record<ThemeMode, Palette> = {
  dark: {
    bg: '#000000',
    glow: 'rgba(255, 90, 42, 0.14)',
    card: '#101214',
    subtle: '#181B1F',
    track: '#22262C',
    border: '#23262C',
    text: '#F4F4EF',
    muted: '#949BA3',
    accent: '#FF5A2A',
    accentInk: '#100B08',
    active: '#2CE59B',
    activeSoft: '#0B261B',
  },
  light: {
    bg: '#F6F5F0',
    glow: 'rgba(224, 65, 20, 0.10)',
    card: '#FFFFFF',
    subtle: '#EEECE5',
    track: '#E2DFD7',
    border: '#E2DFD7',
    text: '#141618',
    muted: '#5D6169',
    accent: '#E04114',
    accentInk: '#FFFFFF',
    active: '#0A8458',
    activeSoft: '#E2F5ED',
  },
};

const FONT_DISPLAY = '"Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif';
const FONT_SANS = '"DM Sans", ui-sans-serif, system-ui, sans-serif';
const FONT_MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

async function waitForFontsReady(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => window.setTimeout(resolve, 800)),
    ]);
  } catch {
    // Proceed with fallback system fonts if font loading fails offline
  }
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
  lineWidth = 2
): void {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (lines.length + 1 >= maxLines) {
        let truncated = candidate;
        while (truncated.length > 1 && ctx.measureText(`${truncated}…`).width > maxWidth) {
          truncated = truncated.slice(0, -1).trimEnd();
        }
        lines.push(`${truncated}…`);
        return lines;
      }
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function formatCaptureDate(ts: number): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
    .format(new Date(ts))
    .replace('.', '')
    .toUpperCase();
}

function drawBrandMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  palette: Palette
): void {
  fillRoundedRect(ctx, x, y, 64, 64, 18, palette.accent);
  ctx.save();
  ctx.strokeStyle = palette.accentInk;
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x + 32, y + 30, 15, Math.PI * 1.05, Math.PI * -0.05, false);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 17, y + 31);
  ctx.lineTo(x + 17, y + 46);
  ctx.moveTo(x + 47, y + 31);
  ctx.lineTo(x + 47, y + 46);
  ctx.stroke();
  ctx.restore();
}

function computeSetsChartHeight(setsCount: number, isStories: boolean): number {
  if (setsCount < 2) return 0;
  if (setsCount <= 5) {
    // Horizontal labeled rows
    return 68 + setsCount * 38 + 18;
  }
  // Vertical columns for 6..10 sets
  return isStories ? 228 : 196;
}

function drawSetsComparisonBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  boxH: number,
  featuredSets: readonly NormalizedCaptureSet[],
  hiddenSetsCount: number,
  totalSetsCount: number,
  palette: Palette
): void {
  fillRoundedRect(ctx, x, y, w, boxH, 26, palette.subtle, palette.border, 1.5);

  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.muted;
  ctx.font = `600 19px ${FONT_SANS}`;
  const chartTitle =
    hiddenSetsCount > 0
      ? `COMPARATIVO DAS PRIMEIRAS ${featuredSets.length} SÉRIES (DE ${totalSetsCount})`
      : `COMPARATIVO ENTRE SÉRIES (${featuredSets.length})`;
  ctx.fillText(chartTitle, x + 28, y + 22);

  ctx.textAlign = 'right';
  ctx.fillStyle = palette.accent;
  ctx.font = `600 17px ${FONT_SANS}`;
  ctx.fillText('● Maior série', x + w - 28, y + 24);

  const innerX = x + 28;
  const innerW = w - 56;

  if (featuredSets.length <= 5) {
    // Horizontal rows with series label, proportional bar track, and jumps + duration
    let rowY = y + 64;
    const labelW = 46;
    const statsW = 190;
    const trackW = innerW - labelW - statsW - 24;

    featuredSets.forEach((s) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = s.isLongest ? palette.text : palette.muted;
      ctx.font = `600 19px ${FONT_MONO}`;
      ctx.fillText(`S${s.index}`, innerX, rowY + 2);

      const trackX = innerX + labelW;
      fillRoundedRect(ctx, trackX, rowY + 5, trackW, 14, 7, palette.track);
      const fillW = Math.max(18, Math.round(trackW * s.ratio));
      fillRoundedRect(
        ctx,
        trackX,
        rowY + 5,
        fillW,
        14,
        7,
        s.isLongest ? palette.accent : palette.active
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = palette.text;
      ctx.font = `600 18px ${FONT_MONO}`;
      ctx.fillText(
        `${s.jumps} pulos · ${formatTimer(s.durationMs)}`,
        innerX + innerW,
        rowY + 2
      );

      rowY += 38;
    });
    return;
  }

  // 6..10 sets: full-width vertical columns with top jump count and bottom S# label
  const colGap = 14;
  const colW = (innerW - colGap * (featuredSets.length - 1)) / featuredSets.length;
  const trackTop = y + 76;
  const trackBottom = y + boxH - 46;
  const maxBarH = trackBottom - trackTop;

  featuredSets.forEach((s, idx) => {
    const cx = innerX + idx * (colW + colGap);
    fillRoundedRect(ctx, cx, trackTop, colW, maxBarH, 10, palette.track);

    const bh = Math.max(14, Math.round(maxBarH * s.ratio));
    const by = trackBottom - bh;
    fillRoundedRect(
      ctx,
      cx,
      by,
      colW,
      bh,
      10,
      s.isLongest ? palette.accent : palette.active
    );

    ctx.textAlign = 'center';
    ctx.fillStyle = palette.text;
    ctx.font = `600 15px ${FONT_MONO}`;
    ctx.fillText(`${s.jumps}`, cx + colW * 0.5, trackTop - 20);

    ctx.fillStyle = s.isLongest ? palette.accent : palette.muted;
    ctx.font = `600 16px ${FONT_MONO}`;
    ctx.fillText(`S${s.index}`, cx + colW * 0.5, trackBottom + 10);
  });
}

export async function renderWorkoutCardBlob(
  vm: WorkoutCaptureViewModel,
  options: WorkoutCaptureOptions
): Promise<Blob> {
  await waitForFontsReady();

  const { width, height } = CAPTURE_DIMENSIONS[options.aspectRatio];
  const isStories = options.aspectRatio === '9:16';
  const palette = PALETTES[options.theme];
  const {
    session,
    cleanNote,
    estimatedKcal,
    hasPersonalRecord,
    showSetsComparison,
    featuredSets,
    hiddenSetsCount,
  } = vm;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Não foi possível inicializar o canvas de captura.');
  }

  const padX = 64;
  const cardW = width - padX * 2;
  const innerPadX = 56;
  const innerPadY = 56;
  const innerW = cardW - innerPadX * 2;

  // Pre-calculate note lines & dynamic card height so content fits snugly with zero dead space
  ctx.font = `500 22px ${FONT_SANS}`;
  const noteLines = cleanNote ? wrapTextLines(ctx, `“${cleanNote}”`, innerW - 56, 2) : [];
  const noteBoxH = noteLines.length > 0 ? 38 + noteLines.length * 30 : 0;

  const headerSectionH = 98 + 2 + (isStories ? 52 : 42);
  const heroTimerBlockH = 36 + (isStories ? 182 : 162) + (isStories ? 64 : 52);
  const tileGap = 22;
  const tileH = isStories ? 154 : 138;
  const gridSectionH = tileH * 2 + tileGap;
  const chartBoxH = showSetsComparison
    ? computeSetsChartHeight(featuredSets.length, isStories)
    : 0;
  const chartSectionH = chartBoxH > 0 ? (isStories ? 32 : 24) + chartBoxH : 0;
  const noteSectionH = noteBoxH > 0 ? (isStories ? 28 : 22) + noteBoxH : 0;

  const cardH =
    innerPadY * 2 +
    headerSectionH +
    heroTimerBlockH +
    gridSectionH +
    chartSectionH +
    noteSectionH;

  const cardTop = Math.max(48, Math.round((height - cardH) * 0.5));

  // 1. Canvas background + atmospheric glow aligned behind the card
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  const glowCenterY = cardTop + 260;
  const radial = ctx.createRadialGradient(
    width * 0.5,
    glowCenterY,
    40,
    width * 0.5,
    glowCenterY,
    540
  );
  radial.addColorStop(0, palette.glow);
  radial.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, width, height);

  // 2. Main card container (dynamically fitted & centered)
  fillRoundedRect(ctx, padX, cardTop, cardW, cardH, 44, palette.card, palette.border, 2);

  const innerX = padX + innerPadX;
  const innerRight = padX + cardW - innerPadX;
  let cursorY = cardTop + innerPadY;

  // 3. Header: Brand + Date/Mode
  drawBrandMark(ctx, innerX, cursorY, palette);

  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.text;
  ctx.font = `700 36px ${FONT_DISPLAY}`;
  ctx.fillText('CordaLeve', innerX + 82, cursorY + 2);

  const modeLabel = session.mode === 'camera' ? 'Câmera leve' : 'No bolso';
  const planLabel = formatPlanSummary(session.plan);
  ctx.fillStyle = palette.muted;
  ctx.font = `500 22px ${FONT_SANS}`;
  ctx.fillText(`${modeLabel} · ${planLabel}`, innerX + 82, cursorY + 42);

  ctx.textAlign = 'right';
  ctx.fillStyle = palette.text;
  ctx.font = `600 22px ${FONT_MONO}`;
  ctx.fillText(formatCaptureDate(session.startedAt), innerRight, cursorY + 6);

  ctx.fillStyle = palette.muted;
  ctx.font = `500 21px ${FONT_MONO}`;
  ctx.fillText(formatTimeOfDay(session.startedAt), innerRight, cursorY + 38);

  cursorY += 98;
  ctx.fillStyle = palette.border;
  ctx.fillRect(innerX, cursorY, innerW, 2);
  cursorY += 2 + (isStories ? 52 : 42);

  // 4. Hero Active Time Metric
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.muted;
  ctx.font = `600 22px ${FONT_SANS}`;
  ctx.fillText('TEMPO ATIVO PULANDO', innerX, cursorY);

  const topBadgeText = hasPersonalRecord
    ? '★ NOVO RECORDE'
    : session.plan && session.plan.type !== 'free' && session.completedPlan
      ? 'OBJETIVO CONCLUÍDO'
      : null;

  if (topBadgeText) {
    ctx.font = `700 18px ${FONT_SANS}`;
    const bw = ctx.measureText(topBadgeText).width + 32;
    fillRoundedRect(
      ctx,
      innerRight - bw,
      cursorY - 6,
      bw,
      36,
      18,
      palette.activeSoft,
      palette.active,
      1.5
    );
    ctx.fillStyle = palette.active;
    ctx.textAlign = 'right';
    ctx.fillText(topBadgeText, innerRight - 16, cursorY + 3);
  }

  cursorY += 36;
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.accent;
  ctx.font = `700 ${isStories ? 168 : 148}px ${FONT_MONO}`;
  ctx.fillText(formatTimer(session.activeMs), innerX - 4, cursorY);

  cursorY += isStories ? 182 : 162;
  ctx.fillStyle = palette.muted;
  ctx.font = `500 24px ${FONT_SANS}`;
  const pauseWord = session.pausesCount === 1 ? 'pausa' : 'pausas';
  const kcalSuffix = estimatedKcal !== null ? `  ·  ~${estimatedKcal} kcal` : '';
  ctx.fillText(
    `Sessão total de ${formatDurationLabel(session.elapsedMs)}  ·  ${session.pausesCount} ${pauseWord}${kcalSuffix}`,
    innerX,
    cursorY
  );

  cursorY += isStories ? 64 : 52;

  // 5. 2x2 Key Metrics Grid
  const tileW = (innerW - tileGap) / 2;
  const metrics = [
    {
      label: 'Pulos estimados',
      value: session.estimatedJumps.toLocaleString('pt-BR'),
    },
    {
      label: 'Cadência média',
      value: session.avgCadence > 0 ? `${session.avgCadence} ppm` : '—',
    },
    {
      label: 'Maior série',
      value: formatDurationLabel(session.longestSetMs),
    },
    {
      label: 'Séries registradas',
      value: `${session.sets.length}`,
    },
  ];

  metrics.forEach((m, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const tx = innerX + col * (tileW + tileGap);
    const ty = cursorY + row * (tileH + tileGap);
    fillRoundedRect(ctx, tx, ty, tileW, tileH, 26, palette.subtle, palette.border, 1.5);

    ctx.fillStyle = palette.muted;
    ctx.font = `500 21px ${FONT_SANS}`;
    ctx.fillText(m.label, tx + 28, ty + 24);

    ctx.fillStyle = palette.text;
    ctx.font = `700 44px ${FONT_MONO}`;
    ctx.fillText(m.value, tx + 28, ty + (isStories ? 70 : 62));
  });

  cursorY += gridSectionH;

  // 6. Sets Comparison Chart (only rendered when there are 2+ sets to compare)
  if (showSetsComparison && chartBoxH > 0) {
    cursorY += isStories ? 32 : 24;
    drawSetsComparisonBox(
      ctx,
      innerX,
      cursorY,
      innerW,
      chartBoxH,
      featuredSets,
      hiddenSetsCount,
      session.sets.length,
      palette
    );
    cursorY += chartBoxH;
  }

  // 7. Optional Note Block
  if (noteLines.length > 0 && noteBoxH > 0) {
    cursorY += isStories ? 28 : 22;
    fillRoundedRect(ctx, innerX, cursorY, innerW, noteBoxH, 22, palette.subtle);
    ctx.textAlign = 'left';
    ctx.fillStyle = palette.text;
    ctx.font = `500 22px ${FONT_SANS}`;
    noteLines.forEach((line, idx) => {
      ctx.fillText(line, innerX + 28, cursorY + 19 + idx * 30);
    });
  }

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Falha ao gerar imagem PNG do treino.'));
        }
      },
      'image/png',
      1.0
    );
  });
}
