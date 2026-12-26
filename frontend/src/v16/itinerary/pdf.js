import { fileLink } from '../../services/fileLinks';
import { getBlockDesc, getBlockDetails, getBlockLinks, getBlockTitle } from './describe';

/** The PDF's built-in font holds only Western letters. One other character garbles the whole line, so replace those. */
const printable = (value) => String(value ?? '')
  .replace(/\s*→\s*/g, ' to ').replace(/₹\s*/g, 'Rs ')
  .replace(/[^\n\x20-\x7e\xa0-\xff–—‘’“”•…€™›]/gu, c => {
    const plain = c.normalize('NFKD').replace(/\p{M}/gu, '');
    return /^[\x20-\x7e]+$/.test(plain) ? plain : /[\p{L}\p{N}]/u.test(c) ? '?' : '';
  });

/** Builds and downloads the client PDF. Returns its number of pages. The layout is the one clients already receive. */
export async function downloadItineraryPdf(local) {
  const { default: jsPDF } = await import('jspdf');

  // ── Page constants ────────────────────────────────────────────────────────
  const PW = 210, PH = 297, ML = 14, MR = 14;
  const CW = PW - ML - MR; // 182 mm

  // ── BDV Colour palette (matches reference PDF) ────────────────────────────
  const NAVY   = [12, 28, 65];        // deep navy background
  const NAVY2  = [22, 40, 85];        // slightly lighter navy (dot pattern)
  const GOLD   = [210, 162, 60];      // BDV gold accent
  const CREAM  = [255, 253, 235];     // warm white text on dark bg
  const CYAN   = [130, 190, 230];     // light blue accent / labels
  const LIGHT  = [245, 247, 252];     // very light bg for cards
  const MUTED  = [115, 138, 165];     // muted blue-grey labels
  const DARK   = [22, 38, 62];        // near-black navy for body text
  const DIVDR  = [210, 220, 235];     // thin divider lines

  // Block accent colours
  const BLOCK_COLORS = {
    DEPARTURE: [74, 163, 255], FLIGHT: [74, 163, 255], TRANSFER: [99, 179, 237],
    FERRY:     [74, 163, 255], WALK:   [99, 179, 237],
    HOTEL:     [210, 162,  60],
    EATERIES:  [218, 108,  70],
    EXCURSION: [42,  175, 105],
    MUST_TRY:  [148, 128, 255],
    INFO:      [148, 128, 255],
  };
  const BLOCK_LABELS = {
    DEPARTURE:'DEPARTURE', FLIGHT:'FLIGHT', TRANSFER:'TRANSFER',
    FERRY:'FERRY', WALK:'ROUTE', HOTEL:'HOTEL',
    EATERIES:'EATERIES', EXCURSION:'EXCURSION', MUST_TRY:'MUST TRY', INFO:'NOTE',
  };

  // ── Image pre-loader (CORS-safe via fetch → base64) ───────────────────────
  const imageCache = {};
  const imageDims  = {};

  const preload = async (relUrl) => {
    if (!relUrl || imageCache[relUrl] !== undefined) return;
    try {
      const res = await fetch(fileLink(relUrl));
      if (!res.ok) { imageCache[relUrl] = null; return; }
      const blob = await res.blob();
      const b64 = await new Promise(r => {
        const fr = new FileReader();
        fr.onloadend = () => r(fr.result);
        fr.readAsDataURL(blob);
      });
      await new Promise(r => {
        const img = new Image();
        img.onload  = () => { imageDims[relUrl] = { w: img.naturalWidth, h: img.naturalHeight }; r(); };
        img.onerror = () => { imageDims[relUrl] = { w: 16, h: 9 }; r(); };
        img.src = b64;
      });
      imageCache[relUrl] = b64;
    } catch { imageCache[relUrl] = null; }
  };

  // Pre-load all block images
  for (const day of (local.days || [])) {
    for (const blk of (day.blocks || [])) {
      if (blk.data?.image_url) await preload(blk.data.image_url);
    }
  }

  // ── jsPDF document ────────────────────────────────────────────────────────
  const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
  const { text, splitTextToSize, getTextWidth } = doc;
  doc.text = (value, ...rest) => text.call(doc, Array.isArray(value) ? value.map(printable) : printable(value), ...rest);
  doc.splitTextToSize = (value, ...rest) => splitTextToSize.call(doc, printable(value), ...rest);
  doc.getTextWidth = (value) => getTextWidth.call(doc, printable(value));
  const BODY_BOT = PH - 13; // lowest point for content, above the footer
  let pageNum = 1;

  // ── Footer helper (gold bar, called on every content page) ────────────────
  const addPageFooter = () => {
    doc.setFillColor(...GOLD);
    doc.rect(0, PH - 10, PW, 10, 'F');
    doc.setTextColor(...NAVY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.text('BLUE DIAMOND VOYAGE  ·  PREMIUM TRAVEL EXPERIENCE', ML, PH - 4.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`${(local.title || 'Itinerary').substring(0, 40)}  ·  Page ${pageNum}`, PW - MR, PH - 4.5, { align: 'right' });
  };


  // ═════════════════════════════════════════════════════════════════════════
  // COVER PAGE
  // ═════════════════════════════════════════════════════════════════════════

  // Full navy background
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, PW, PH, 'F');

  // Subtle dot pattern (simulates the cross/grid pattern in reference)
  doc.setFillColor(...NAVY2);
  for (let px = 6; px < PW - 4; px += 8) {
    for (let py = 6; py < PH - 14; py += 8) {
      doc.rect(px, py, 0.5, 0.5, 'F');
      doc.rect(px + 1.2, py, 0.5, 0.5, 'F');
      doc.rect(px, py + 1.2, 0.5, 0.5, 'F');
    }
  }

  // Gold top accent bar (full width)
  doc.setFillColor(...GOLD);
  doc.rect(0, 0, PW, 7, 'F');

  // ── Brand header ────────────────────────────────────────────────────────
  doc.setTextColor(...GOLD);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('BLUE DIAMOND VOYAGE', ML, 22);

  doc.setTextColor(...CYAN);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text('PREMIUM TRAVEL EXPERIENCE  |  RAJKOT, GUJARAT, INDIA', ML, 29);

  // Gold separator line
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.4);
  doc.line(ML, 33, PW - MR, 33);

  // ── Main client / trip name (large bold) ────────────────────────────────
  const coverName = local.client_name || local.title || 'Your Itinerary';
  doc.setTextColor(...CREAM);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  const coverNameLines = doc.splitTextToSize(coverName, CW);
  doc.text(coverNameLines, ML, 50);
  let afterCoverName = 50 + coverNameLines.length * 10;

  // Destination (light blue, smaller)
  if (local.destination) {
    doc.setTextColor(...CYAN);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.text(local.destination.toUpperCase(), ML, afterCoverName + 5);
    afterCoverName += 13;
  }

  // Trip title (if different from client name)
  if (local.title && local.client_name && local.title !== local.client_name) {
    doc.setTextColor(190, 210, 235);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.text(`"${local.title}"`, ML, afterCoverName + 2);
    afterCoverName += 10;
  }

  // ── Info boxes row (Departure | Return | Duration | Travellers) ──────────
  const totalDays   = (local.days || []).length;
  const totalBlocks = (local.days || []).reduce((s, d2) => s + (d2.blocks || []).length, 0);
  const hasPhotos   = (local.days || []).some(d2 => (d2.blocks || []).some(b => b.data?.image_url));

  const infoBoxData = [
    { label: 'DEPARTURE',  value: local.start_date || null },
    { label: 'RETURN',     value: local.end_date   || null },
    { label: 'DURATION',   value: totalDays > 0 ? `${totalDays} Day${totalDays !== 1 ? 's' : ''}` : null },
    { label: 'TRAVELLERS', value:
      [local.pax_adults   > 0 && `${local.pax_adults} Adult${local.pax_adults   !== 1 ? 's' : ''}`,
       local.pax_children > 0 && `${local.pax_children} Child${local.pax_children !== 1 ? 'ren' : ''}`
      ].filter(Boolean).join(' + ') || null },
  ].filter(b => b.value);

  if (infoBoxData.length > 0) {
    const boxY = Math.max(afterCoverName + 18, 135);
    const boxCount  = infoBoxData.length;
    const boxGap    = 3;
    const boxW      = (CW - boxGap * (boxCount - 1)) / boxCount;
    const boxH      = 22;

    infoBoxData.forEach((box, i) => {
      const bx = ML + i * (boxW + boxGap);
      // Outlined box (light blue border)
      doc.setDrawColor(...CYAN);
      doc.setLineWidth(0.4);
      doc.rect(bx, boxY, boxW, boxH);
      // Label (light blue, small caps)
      doc.setTextColor(...CYAN);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.text(box.label, bx + boxW / 2, boxY + 8, { align: 'center' });
      // Value (cream, bold)
      doc.setTextColor(...CREAM);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      const vl = doc.splitTextToSize(box.value, boxW - 4);
      doc.text(vl, bx + boxW / 2, boxY + 16, { align: 'center' });
    });

    // Meal preference (below boxes)
    const mpY = boxY + boxH + 8;
    if (local.meal_preference) {
      doc.setTextColor(...CYAN);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.text('MEAL PREFERENCE', ML, mpY);
      doc.setTextColor(...CREAM);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text(local.meal_preference, ML + 42, mpY);
    }

    // What's included legend
    const lgY = Math.max(mpY + (local.meal_preference ? 10 : 2), boxY + boxH + 14);
    doc.setDrawColor(40, 60, 110);
    doc.setLineWidth(0.3);
    doc.line(ML, lgY, PW - MR, lgY);

    doc.setTextColor(...CYAN);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text("WHAT'S INCLUDED:", ML, lgY + 7);

    const lgItems = [
      { c: [74,163,255],  l: 'Flights & Transfers' },
      { c: [210,162, 60], l: 'Hotels' },
      { c: [218,108, 70], l: 'Dining' },
      { c: [42, 175,105], l: 'Excursions' },
      { c: [148,128,255], l: 'Tips & Notes' },
    ];
    let lgx = ML;
    lgItems.forEach((item) => {
      doc.setFillColor(...item.c);
      doc.rect(lgx, lgY + 10.5, 3, 3, 'F');
      doc.setTextColor(195, 213, 235);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.text(item.l, lgx + 4.5, lgY + 13.2);
      lgx += 36;
    });

    // Programme summary line
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text(
      `${totalDays} Days  ·  ${totalBlocks} Activities${hasPhotos ? '  ·  Photos Included' : ''}`,
      ML, lgY + 22
    );
  }

  // Cover footer (gold)
  doc.setFillColor(...GOLD);
  doc.rect(0, PH - 11, PW, 11, 'F');
  doc.setTextColor(...NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text(
    `Prepared on ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}`,
    ML, PH - 5
  );
  doc.text('CONFIDENTIAL  ·  CLIENT TRAVEL DOCUMENT', PW - MR, PH - 5, { align: 'right' });

  // ═════════════════════════════════════════════════════════════════════════
  // PAGE 2 — FLIGHTS & ACCOMMODATION SUMMARY
  // ═════════════════════════════════════════════════════════════════════════
  {
    // Collect all flight and hotel blocks across all days
    const allFlights = [];
    const allHotels  = [];
    for (const day of (local.days || [])) {
      for (const blk of (day.blocks || [])) {
        if (blk.block_type === 'FLIGHT' || blk.block_type === 'DEPARTURE') {
          allFlights.push({ day, blk });
        }
        if (blk.block_type === 'HOTEL') {
          allHotels.push({ day, blk });
        }
      }
    }

    if (allFlights.length || allHotels.length) {
      doc.addPage();
      pageNum++;
      addPageFooter();

      // Section header bar
      doc.setFillColor(...NAVY);
      doc.rect(0, 0, PW, 18, 'F');
      doc.setFillColor(...GOLD);
      doc.rect(0, 0, PW, 1.5, 'F');
      doc.setFillColor(...GOLD);
      doc.rect(0, 0, 5, 18, 'F');
      doc.setTextColor(...GOLD);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('FLIGHTS & ACCOMMODATION SUMMARY', ML + 4, 12);

      let sy = 24;

      // ── Flight schedule ─────────────────────────────────────────────
      if (allFlights.length) {
        // Section heading
        doc.setFillColor(...NAVY);
        doc.rect(ML, sy, CW, 7, 'F');
        doc.setTextColor(...CYAN);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.text('FLIGHT SCHEDULE', ML + 3, sy + 5);
        sy += 9;

        // Table header
        const fCols = [
          { label: 'DATE',     w: 24 },
          { label: 'FLIGHT',   w: 26 },
          { label: 'ROUTE',    w: 48 },
          { label: 'DEPARTS', w: 18 },
          { label: 'ARRIVES', w: 18 },
          { label: 'PNR / REF', w: 26 },
          { label: 'BAGGAGE',  w: 22 },
        ];
        let cx = ML;
        doc.setFillColor(22, 40, 85);
        doc.rect(ML, sy, CW, 6, 'F');
        fCols.forEach(col => {
          doc.setTextColor(...CYAN);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6);
          doc.text(col.label, cx + 1.5, sy + 4.2);
          cx += col.w;
        });
        sy += 7;

        // Table rows
        allFlights.forEach(({ blk }, ri) => {
          const d = blk.data || {};
          const rowData = [
            d.dep_date || '',
            [d.airline, d.flight_no].filter(Boolean).join(' '),
            [d.from_airport, d.to_airport].filter(Boolean).join(' → '),
            d.dep_time || '',
            d.arr_time || '',
            d.pnr || '',
            d.baggage || '',
          ];
          const rowH = 6.5;
          if (ri % 2 === 0) {
            doc.setFillColor(245, 247, 252);
            doc.rect(ML, sy, CW, rowH, 'F');
          }
          let rx = ML;
          fCols.forEach((col, ci) => {
            const txt = doc.splitTextToSize(rowData[ci] || '', col.w - 3);
            doc.setTextColor(...DARK);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7);
            doc.text(txt[0] || '', rx + 1.5, sy + 4.5);
            rx += col.w;
          });
          sy += rowH;
          if (sy > BODY_BOT - 30) { doc.addPage(); pageNum++; addPageFooter(); sy = 15; }
        });
        sy += 6;
      }

      // ── Accommodation list ──────────────────────────────────────────
      if (allHotels.length) {
        if (sy > BODY_BOT - 60) { doc.addPage(); pageNum++; addPageFooter(); sy = 15; }

        doc.setFillColor(...NAVY);
        doc.rect(ML, sy, CW, 7, 'F');
        doc.setTextColor(210, 162, 60);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.text('ACCOMMODATION', ML + 3, sy + 5);
        sy += 9;

        // Hotel table header
        const hCols = [
          { label: 'HOTEL',          w: 50 },
          { label: 'CITY',           w: 28 },
          { label: 'CHECK-IN',       w: 28 },
          { label: 'CHECK-OUT',      w: 28 },
          { label: 'ROOM / MEAL',    w: 28 },
          { label: 'CONF. NO.',      w: 20 },
        ];
        let hx = ML;
        doc.setFillColor(22, 40, 85);
        doc.rect(ML, sy, CW, 6, 'F');
        hCols.forEach(col => {
          doc.setTextColor(210, 162, 60);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6);
          doc.text(col.label, hx + 1.5, sy + 4.2);
          hx += col.w;
        });
        sy += 7;

        allHotels.forEach(({ blk }, ri) => {
          const d = blk.data || {};
          const rowData = [
            d.hotel_name || '',
            d.city || '',
            [d.check_in_date, d.check_in_time].filter(Boolean).join(' · '),
            [d.check_out_date, d.check_out_time].filter(Boolean).join(' · '),
            [d.room_type, d.meal_plan].filter(Boolean).join(' / '),
            d.conf_no || '',
          ];
          const rowH = 7;
          if (ri % 2 === 0) {
            doc.setFillColor(245, 247, 252);
            doc.rect(ML, sy, CW, rowH, 'F');
          }
          let rx = ML;
          hCols.forEach((col, ci) => {
            const txt = doc.splitTextToSize(rowData[ci] || '', col.w - 3);
            doc.setTextColor(...DARK);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7);
            doc.text(txt[0] || '', rx + 1.5, sy + 4.8);
            rx += col.w;
          });
          sy += rowH;
          if (sy > BODY_BOT - 20) { doc.addPage(); pageNum++; addPageFooter(); sy = 15; }
        });
      }
    }
  }

  // ═════════════════════════════════════════════════════════════════════════
  // DAY PAGES
  // ═════════════════════════════════════════════════════════════════════════
  const HDR_H    = 26;

  (local.days || []).forEach((day) => {
    // ── Day header page ──────────────────────────────────────────────────
    doc.addPage();
    pageNum++;

    // Navy header band
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, PW, HDR_H, 'F');
    // Gold left stripe
    doc.setFillColor(...GOLD);
    doc.rect(0, 0, 5, HDR_H, 'F');
    // Gold thin top rule
    doc.setFillColor(...GOLD);
    doc.rect(0, 0, PW, 1.2, 'F');

    // DAY N — pull out day name + city from day_label
    const dayNum = String(day.day_number).padStart(2, '0');
    // Parse date to get weekday
    let weekday = '';
    if (day.date) {
      try {
        const parts = day.date.split(' ');
        // Try "17 June 2026" format
        const dateObj = new Date(`${parts[1]} ${parts[0]}, ${parts[2]}`);
        if (!isNaN(dateObj)) {
          weekday = dateObj.toLocaleDateString('en-GB', { weekday: 'long' }).toUpperCase();
        }
      } catch (_) {}
    }
    // City/theme from day_label (strip "Day N - " prefix)
    const dayTheme = (day.day_label || '')
      .replace(/^day\s*\d+\s*[-–:·]?\s*/i, '')
      .trim()
      .toUpperCase();

    // "DAY 01" in gold, large
    doc.setTextColor(...GOLD);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.text(`DAY ${dayNum}`, ML + 4, 16);
    const dayNumW = doc.getTextWidth(`DAY ${dayNum}`);

    // Separator dot
    doc.setTextColor(100, 130, 175);
    doc.setFontSize(14);
    doc.text('·', ML + 4 + dayNumW + 3, 16);
    const dotW = doc.getTextWidth('·');

    // Weekday in CYAN
    if (weekday) {
      doc.setTextColor(...CYAN);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(weekday, ML + 4 + dayNumW + 3 + dotW + 3, 16);
    }

    // Theme / city (second line)
    const subtitleParts = [day.date, dayTheme].filter(Boolean).join('   ·   ');
    if (subtitleParts) {
      doc.setTextColor(175, 200, 230);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(subtitleParts, ML + 4, 23);
    }

    // Page footer
    addPageFooter();

    // Light separator line below header
    doc.setFillColor(225, 232, 245);
    doc.rect(0, HDR_H, PW, 1.5, 'F');

    let y = HDR_H + 6;

    if (!(day.blocks || []).length) {
      doc.setTextColor(...MUTED);
      doc.setFontSize(9);
      doc.text('No activities scheduled for this day.', ML + 5, y + 8);
      return;
    }

    // ── Blocks ────────────────────────────────────────────────────────
    (day.blocks || []).forEach((block) => {
      const clr     = BLOCK_COLORS[block.block_type] || [120, 140, 165];
      const lbl     = BLOCK_LABELS[block.block_type] || block.block_type;
      const title   = getBlockTitle(block);
      const desc    = getBlockDesc(block);
      const details = getBlockDetails(block).filter(([, v]) => v);
      const notes   = block.data?.notes || '';
      const imgKey  = block.data?.image_url;
      const imgB64  = imgKey ? imageCache[imgKey] : null;
      const dims    = imgKey ? imageDims[imgKey] : null;

      // Estimate total block height (for page-break logic)
      let estH = 12; // type-bar row
      if (imgB64) estH += Math.min(52, dims ? (dims.h / dims.w) * CW : 46) + 3;
      const _tl = doc.splitTextToSize(title, CW - 10);
      estH += _tl.length * 5.5 + 3;
      estH += details.length * 5;
      if (desc)  estH += Math.ceil(desc.length / 65) * 4.5 + 4;
      if (notes) estH += Math.ceil(notes.length / 65) * 4.2 + 7;
      const _blinks = getBlockLinks(block);
      if (_blinks.length > 0) estH += _blinks.length * 5.5 + 6;
      estH += 8; // separator gap

      // Page break if not enough room
      if (y + estH > BODY_BOT) {
        doc.addPage();
        pageNum++;
        // Continuation mini header
        doc.setFillColor(...NAVY);
        doc.rect(0, 0, PW, 14, 'F');
        doc.setFillColor(...GOLD);
        doc.rect(0, 0, 5, 14, 'F');
        doc.setFillColor(...GOLD);
        doc.rect(0, 0, PW, 1.2, 'F');
        doc.setTextColor(...GOLD);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.text(`DAY ${day.day_number}  (continued)`, ML + 2, 10);
        doc.setFillColor(225, 232, 245);
        doc.rect(0, 14, PW, 1.5, 'F');
        addPageFooter();
        y = 20;
      }

      // ── Block photo ──────────────────────────────────────────────────
      if (imgB64) {
        const maxH = 52;
        const imgW = CW;
        const ar   = dims ? dims.h / dims.w : 9 / 16;
        const imgH = Math.min(imgW * ar, maxH);
        try {
          doc.addImage(imgB64, 'JPEG', ML, y, imgW, imgH, undefined, 'FAST');
        } catch (e) {
          console.warn('[ItineraryDesigner] JPEG image failed, trying PNG fallback:', e);
          try { doc.addImage(imgB64, 'PNG', ML, y, imgW, imgH, undefined, 'FAST'); } catch (e2) { console.warn('[ItineraryDesigner] PNG fallback also failed, skipping image:', e2); }
        }
        y += imgH + 3;
      }

      // ── Type bar (coloured left stripe + badge text) ─────────────────
      doc.setFillColor(...clr);
      doc.rect(ML, y, 4, 10, 'F');

      // Badge label
      doc.setTextColor(...clr);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.text(lbl, ML + 6, y + 6.5);

      // Time (if present)
      const lblPxW = lbl.length * 1.65 + 3;
      if (block.time) {
        doc.setTextColor(...MUTED);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.text(block.time, ML + 6 + lblPxW, y + 6.5);
      }

      // Status badge (right-aligned)
      if (block.status) {
        const sc = ({
          booked:    [42, 175, 105],
          included:  [42, 175, 105],
          optional:  [210, 162, 60],
          suggested: [120, 140, 165],
        })[block.status.toLowerCase()] || [120, 140, 165];
        doc.setTextColor(...sc);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.text(block.status.toUpperCase(), PW - MR, y + 6.5, { align: 'right' });
      }
      y += 12;

      // ── Block title ─────────────────────────────────────────────────
      doc.setTextColor(...DARK);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      const tLines = doc.splitTextToSize(title, CW - 10);
      doc.text(tLines, ML + 6, y);
      y += tLines.length * 5.5 + 2;

      // ── Detail rows ─────────────────────────────────────────────────
      if (details.length > 0) {
        const LW = 36, VW = CW - LW - 12;
        details.forEach(([lbl2, val]) => {
          if (!val) return;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7);
          doc.setTextColor(...MUTED);
          doc.text(String(lbl2), ML + 6, y);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8);
          doc.setTextColor(...DARK);
          const vl = doc.splitTextToSize(String(val), VW);
          doc.text(vl, ML + 6 + LW, y);
          y += Math.max(5, vl.length * 4.5);
        });
        y += 1;
      }

      // ── Description ─────────────────────────────────────────────────
      if (desc) {
        doc.setTextColor(...MUTED);
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7.5);
        const dLines = doc.splitTextToSize(desc, CW - 10);
        doc.text(dLines, ML + 6, y);
        y += dLines.length * 4.2 + 3;
      }

      // ── Notes (light info box with blue left accent) ─────────────────
      if (notes) {
        const noteLines = doc.splitTextToSize(`Note: ${notes}`, CW - 16);
        const noteH     = noteLines.length * 4.2 + 7;
        // Light box fill
        doc.setFillColor(235, 241, 252);
        doc.rect(ML + 4, y, CW - 4, noteH, 'F');
        // Blue left accent
        doc.setFillColor(...CYAN);
        doc.rect(ML + 4, y, 2.5, noteH, 'F');
        // Note text
        doc.setTextColor(45, 75, 130);
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7.5);
        doc.text(noteLines, ML + 9, y + 4);
        y += noteH + 3;
      }

      // ── Clickable Links (Maps / Phone / Directions) ──────────────────
      const blockLinks = getBlockLinks(block);
      if (blockLinks.length > 0) {
        y += 2;
        const LINK_CLR = [74, 163, 255];
        blockLinks.forEach(({ label, url }) => {
          // Arrow prefix
          const fullLabel = '›  ' + label;
          doc.setTextColor(...LINK_CLR);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.5);
          const tw = doc.getTextWidth(fullLabel);
          // Render the text with an invisible link annotation on top
          doc.text(fullLabel, ML + 6, y);
          doc.link(ML + 6, y - 3.5, Math.min(tw, CW - 8), 5, { url });
          // Manual underline (blue, thin)
          doc.setDrawColor(...LINK_CLR);
          doc.setLineWidth(0.15);
          doc.line(ML + 6, y + 0.9, ML + 6 + tw, y + 0.9);
          y += 5.5;
        });
        y += 1;
      }

      // ── Divider ──────────────────────────────────────────────────────
      doc.setDrawColor(...DIVDR);
      doc.setLineWidth(0.2);
      doc.line(ML + 6, y + 1, PW - MR, y + 1);
      y += 7;
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // TRIP AT A GLANCE (summary page)
  // ═════════════════════════════════════════════════════════════════════════
  doc.addPage();
  pageNum++;

  // Header band
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, PW, 24, 'F');
  doc.setFillColor(...GOLD);
  doc.rect(0, 0, 5, 24, 'F');
  doc.setFillColor(...GOLD);
  doc.rect(0, 0, PW, 1.2, 'F');
  doc.setTextColor(...GOLD);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('TRIP AT A GLANCE', ML + 2, 15.5);
  addPageFooter();
  doc.setFillColor(225, 232, 245);
  doc.rect(0, 24, PW, 1.5, 'F');

  let sy = 32;

  (local.days || []).forEach((day) => {
    if (sy > BODY_BOT - 5) {
      doc.addPage();
      pageNum++;
      doc.setFillColor(...NAVY);
      doc.rect(0, 0, PW, 14, 'F');
      doc.setFillColor(...GOLD);
      doc.rect(0, 0, 5, 14, 'F');
      doc.setTextColor(...GOLD);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text('TRIP AT A GLANCE (cont.)', ML + 2, 9.5);
      addPageFooter();
      sy = 20;
    }

    // Day row
    doc.setFillColor(235, 240, 252);
    doc.rect(ML, sy, CW, 8.5, 'F');
    doc.setFillColor(...GOLD);
    doc.rect(ML, sy, 4, 8.5, 'F');
    doc.setTextColor(...NAVY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(`Day ${day.day_number}`, ML + 6, sy + 5.8);
    if (day.date || day.day_label) {
      doc.setTextColor(...MUTED);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.text([day.date, day.day_label].filter(Boolean).join('  ·  '), ML + 22, sy + 5.8);
    }
    sy += 10;

    (day.blocks || []).forEach((block) => {
      if (sy > BODY_BOT - 5) {
        doc.addPage();
        pageNum++;
        addPageFooter();
        sy = 10;
      }
      const clr = BLOCK_COLORS[block.block_type] || [120, 140, 165];
      // Colour dot
      doc.setFillColor(...clr);
      doc.rect(ML + 6, sy + 2, 3, 3.5, 'F');
      // Title
      doc.setTextColor(...DARK);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      const sl = doc.splitTextToSize(getBlockTitle(block), CW - 18);
      doc.text(sl, ML + 11, sy + 5);
      // Time
      if (block.time) {
        doc.setTextColor(...MUTED);
        doc.setFontSize(6.5);
        doc.text(block.time, PW - MR, sy + 5, { align: 'right' });
      }
      sy += sl.length * 4.5 + 2.5;
    });
    sy += 4;
  });

  // ─── CLOSING PAGE — Blue Diamond Voyage company info ──────────────────
  doc.addPage();
  pageNum++;

  // Full navy background
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, PW, PH, 'F');
  doc.setFillColor(...GOLD);
  doc.rect(0, 0, PW, 1.5, 'F');

  // Diamond logo placeholder area
  doc.setFillColor(22, 40, 85);
  doc.roundedRect(PW / 2 - 28, 40, 56, 56, 5, 5, 'F');
  doc.setFillColor(...GOLD);
  doc.triangle(PW / 2 - 9, 68, PW / 2 + 9, 68, PW / 2, 57, 'F');
  doc.triangle(PW / 2 - 9, 68, PW / 2 + 9, 68, PW / 2, 79, 'F');

  // Company name
  doc.setTextColor(...GOLD);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('BLUE DIAMOND VOYAGE', PW / 2, 110, { align: 'center' });

  doc.setTextColor(...CYAN);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('CRAFTING EXTRAORDINARY JOURNEYS SINCE 1999', PW / 2, 120, { align: 'center' });

  // Separator
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.4);
  doc.line(PW / 2 - 40, 126, PW / 2 + 40, 126);

  // Contact info
  const cInfo = [
    'Rajkot, Gujarat, India',
    'bluediamondvoyage@gmail.com',
    'www.bluediamondvoyage.com',
  ];
  doc.setTextColor(175, 200, 230);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  cInfo.forEach((line, i) => {
    doc.text(line, PW / 2, 134 + i * 8, { align: 'center' });
  });

  // "Thank you" message
  doc.setTextColor(195, 213, 235);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  const thankMsg = `Thank you for choosing Blue Diamond Voyage, ${local.client_name || 'our valued guest'}.`;
  doc.text(thankMsg, PW / 2, 168, { align: 'center' });
  doc.setFontSize(7.5);
  doc.text('We look forward to curating an unforgettable journey for you.', PW / 2, 178, { align: 'center' });

  // Document ref bar
  doc.setFillColor(22, 40, 85);
  doc.rect(0, PH - 20, PW, 20, 'F');
  doc.setFillColor(...GOLD);
  doc.rect(0, PH - 20, PW, 1, 'F');
  doc.setTextColor(...GOLD);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text(
    `Document generated on ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}  ·  CONFIDENTIAL`,
    PW / 2, PH - 8,
    { align: 'center' }
  );

  // ── Save ─────────────────────────────────────────────────────────────────
  const fname = `${(local.title || 'Itinerary').replace(/[^a-zA-Z0-9 _-]/g, '').trim()}_BDV.pdf`;
  doc.save(fname);
  return pageNum;
}
