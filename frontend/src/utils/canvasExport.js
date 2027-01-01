/**
 * Triggers a client-side file download for a generated Blob.
 *
 * @param {Blob} blob
 * @param {string} filename
 */
export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Splits text into lines that fit within `maxWidth` using the active canvas font.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} maxWidth
 * @returns {string[]}
 */
export function wrapCanvasText(ctx, text, maxWidth) {
  const words = String(text || '')
    .split(/\s+/)
    .filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }

  if (current) lines.push(current);
  return lines;
}

/**
 * Renders recommended courses to a 2x Retina summary card and returns a PNG Blob.
 *
 * @param {import('./messageParser.js').RecommendedCourse[]} courses
 * @param {typeof import('../i18n/translations.js').translations.it} t
 * @returns {Promise<Blob | null>}
 */
export function generateCoursesPngBlob(courses, t) {
  return new Promise((resolve) => {
    const scale = 2;
    const width = 760;
    const padX = 40;
    const cardPad = 24;
    const innerWidth = width - padX * 2 - cardPad * 2;

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');
    if (!mCtx) {
      resolve(null);
      return;
    }

    const prepared = courses.map((course, idx) => {
      mCtx.font = 'bold 20px system-ui, -apple-system, sans-serif';
      const titleLines = wrapCanvasText(mCtx, `${idx + 1}. ${course.title}`, innerWidth);

      mCtx.font = '600 13px system-ui, -apple-system, sans-serif';
      const metaText = `${t.freeBadge}  ·  ${course.modality}  ·  ${course.duration}`;
      const metaLines = wrapCanvasText(mCtx, metaText, innerWidth);

      mCtx.font = '600 14px system-ui, -apple-system, sans-serif';
      const skillsLines = course.skills.length
        ? wrapCanvasText(
            mCtx,
            `${t.skillsHeading}: ${course.skills.join(', ')}`,
            innerWidth
          )
        : [];

      mCtx.font = '14px system-ui, -apple-system, sans-serif';
      const reasonLines = course.whyItFits
        ? wrapCanvasText(mCtx, `${t.whyItFitsLabel} ${course.whyItFits}`, innerWidth)
        : [];

      const height =
        cardPad +
        titleLines.length * 26 +
        8 +
        metaLines.length * 20 +
        (skillsLines.length ? 10 + skillsLines.length * 20 : 0) +
        (reasonLines.length ? 10 + reasonLines.length * 20 : 0) +
        cardPad;

      return { titleLines, metaLines, skillsLines, reasonLines, height };
    });

    const headerHeight = 116;
    const footerHeight = 64;
    const cardsTotalHeight = prepared.reduce(
      (sum, item, idx) => sum + item.height + (idx > 0 ? 20 : 0),
      0
    );
    const totalHeight = headerHeight + 28 + cardsTotalHeight + footerHeight;

    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = totalHeight * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve(null);
      return;
    }
    ctx.scale(scale, scale);

    ctx.fillStyle = '#F5EFE6';
    ctx.fillRect(0, 0, width, totalHeight);

    ctx.fillStyle = '#1B4332';
    ctx.fillRect(0, 0, width, headerHeight);
    ctx.fillStyle = '#C85A32';
    ctx.fillRect(0, headerHeight, width, 5);

    ctx.fillStyle = '#FFFDF9';
    ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
    ctx.fillText('IncluDO', padX, 48);

    ctx.fillStyle = '#D5E5DC';
    ctx.font = '15px system-ui, -apple-system, sans-serif';
    ctx.fillText(t.headerSubtitle, padX, 78);

    let y = headerHeight + 30;

    prepared.forEach((item) => {
      ctx.fillStyle = '#FFFDF9';
      ctx.strokeStyle = '#DFD3C1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(padX, y, width - padX * 2, item.height, 16);
      ctx.fill();
      ctx.stroke();

      let cursorY = y + cardPad + 16;

      ctx.fillStyle = '#1B4332';
      ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
      for (const line of item.titleLines) {
        ctx.fillText(line, padX + cardPad, cursorY);
        cursorY += 26;
      }

      cursorY += 4;

      ctx.fillStyle = '#C85A32';
      ctx.font = '600 13px system-ui, -apple-system, sans-serif';
      for (const line of item.metaLines) {
        ctx.fillText(line, padX + cardPad, cursorY);
        cursorY += 20;
      }

      if (item.skillsLines.length) {
        cursorY += 6;
        ctx.fillStyle = '#1B4332';
        ctx.font = '600 14px system-ui, -apple-system, sans-serif';
        for (const line of item.skillsLines) {
          ctx.fillText(line, padX + cardPad, cursorY);
          cursorY += 20;
        }
      }

      if (item.reasonLines.length) {
        cursorY += 6;
        ctx.fillStyle = '#44403C';
        ctx.font = '14px system-ui, -apple-system, sans-serif';
        for (const line of item.reasonLines) {
          ctx.fillText(line, padX + cardPad, cursorY);
          cursorY += 20;
        }
      }

      y += item.height + 20;
    });

    ctx.fillStyle = '#57534E';
    ctx.font = '13px system-ui, -apple-system, sans-serif';
    ctx.fillText(t.docFooterNote, padX, totalHeight - 24);

    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}
