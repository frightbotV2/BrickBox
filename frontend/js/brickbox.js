// =====================================================================
// brickbox.js - builds brick boxes (crates). Used by the inventory and the main page's sample boxes.
// Its look (sizes, positions, colors) is in css/brickbox.css.
// Needs common.js loaded first (el, formatNumber, makeImage, paintSwatch, pieceImageUrl,
// isRealColor, sumQuantities, DEFAULT_IMAGE_COLOR_ID).
//
// Use:  BrickBox.makeBox(item, "detailed" | "compact")             -> a box that opens the piece
//       BrickBox.makeBox(item, "detailed", { link: false })         -> a box that opens nothing
// "item" has the same shape the server sends for one inventory box:
//   { id, name, part_num, part_system, category_name, image_url, alias, comments,
//     colors: [{ color_id, color_name, rgb, quantity }] }
//
// Every box has a fixed shape. The content sits on top of the crate drawing:
//   a.brick-box.detailed / a.brick-box.compact   the whole box (a div instead of a link if link: false)
//     svg.crate-outline      the crate drawing (behind everything)
//     span.system-badge      Lego / Technic / Duplo / Modulex / Other
//     div.piece-image-frame  img.piece-image (or div.image-placeholder "No image")
//     div.color-sheet
//       ul.color-grid        li.color-cell: span.swatch + span.color-qty
//                            li.color-more: "+N more"
//       p.piece-total        "Total: N"
//     div.piece-info         p.piece-name, p.piece-design-id, p.piece-category (detailed only)
//     div.piece-tag          p.piece-alias, p.piece-comments (detailed only)
//
// Colors shown (as many as the sheet holds; with more, the last spot becomes "+N more"):
//   detailed = 2 columns x 4 rows = 8
//   compact  = 1 column x 3 rows  = 3
//
// Everything is wrapped in one object (BrickBox), like a Java class with one public
// static method, so its helper names can't clash with the page scripts.
// =====================================================================

const BrickBox = (() => {
  // ---------- Settings ----------
  const COLOR_SPOTS = { detailed: 8, compact: 3 };
  const SVG_NS = "http://www.w3.org/2000/svg";
  const CRATE_SIZES = { detailed: "0 0 360 230", compact: "0 0 220 170" };

  // ===================================================================
  // CRATE OUTLINES (the crate drawings)
  // Added to the page once, then every box shows one with <use href="#crate-...">.
  // To use your own Figma export: replace the shapes inside a <symbol>,
  // keeping its id and viewBox. Colors come from css/brickbox.css (--crate-...).
  // ===================================================================
  const CRATE_DRAWINGS = `
<svg width="0" height="0" style="position: absolute" aria-hidden="true">

  <!-- Detailed view: 360 x 230 -->
  <symbol id="crate-detailed" viewBox="0 0 360 230">
    <g stroke="currentColor" stroke-width="2" stroke-linejoin="round">
      <!-- side of the crate (3D edge) -->
      <polygon points="4,16 24,6 24,224 4,214" fill="var(--crate-side)"/>
      <!-- front of the crate -->
      <rect x="24" y="6" width="330" height="218" fill="var(--crate-face)"/>
      <!-- color sheet (a sheet of paper with a slight wave at the bottom) -->
      <path d="M160 6 V138 C200 146 230 130 270 138 S330 144 354 136 V6 Z" fill="var(--crate-sheet)"/>
      <!-- system badge -->
      <rect x="34" y="16" width="116" height="24" fill="var(--crate-sheet)"/>
      <!-- piece image frame -->
      <rect x="40" y="48" width="100" height="92" rx="12" fill="var(--crate-sheet)"/>
      <!-- piece data -->
      <rect x="34" y="150" width="162" height="64" fill="var(--crate-sheet)"/>
      <!-- tag (arrow-shaped label) -->
      <polygon points="210,182 230,150 348,150 348,214 230,214" fill="var(--crate-tag)"/>
    </g>
  </symbol>

  <!-- Compact view: 220 x 170 -->
  <symbol id="crate-compact" viewBox="0 0 220 170">
    <g stroke="currentColor" stroke-width="2" stroke-linejoin="round">
      <!-- side of the crate (3D edge) -->
      <polygon points="2,12 16,4 16,166 2,158" fill="var(--crate-side)"/>
      <!-- front of the crate -->
      <rect x="16" y="4" width="202" height="162" fill="var(--crate-face)"/>
      <!-- color sheet (a sheet of paper with a slight wave on the left) -->
      <path d="M142 4 C136 34 148 62 141 90 S138 112 142 120 H218 V4 Z" fill="var(--crate-sheet)"/>
      <!-- divider above the piece data -->
      <line x1="16" y1="120" x2="218" y2="120"/>
      <!-- system badge -->
      <rect x="24" y="12" width="76" height="18" fill="var(--crate-sheet)"/>
      <!-- piece image frame -->
      <rect x="30" y="36" width="92" height="78" rx="10" fill="var(--crate-sheet)"/>
    </g>
  </symbol>

</svg>`;

  // The drawings are fixed text written here (no user input), so inserting them as HTML is safe
  document.body.insertAdjacentHTML("afterbegin", CRATE_DRAWINGS);

  // ===================================================================
  // BUILDING ONE BOX (each part of the box has its own function, in the order they appear)
  // ===================================================================

  // The crate drawing behind the box
  function makeOutline(view) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "crate-outline");
    svg.setAttribute("viewBox", CRATE_SIZES[view]);
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(SVG_NS, "use");
    use.setAttribute("href", "#crate-" + view);
    svg.append(use);
    return svg;
  }

  // The box's picture address: the piece in the box's first real color
  // (or the address the item already has, like the main page's samples)
  function imageUrlFor(item) {
    if (item.image_url) return item.image_url;
    const realColor = item.colors.find((c) => isRealColor(c.color_id));
    const colorId = realColor ? realColor.color_id : DEFAULT_IMAGE_COLOR_ID;
    return pieceImageUrl(item.part_num, colorId);
  }

  // The picture in its frame ("No image" if it can't be loaded)
  function makeImageFrame(item) {
    const frame = el("div", "piece-image-frame");
    frame.append(makeImage(imageUrlFor(item), item.name, "piece-image"));
    return frame;
  }

  // Color square for one color of the box
  function makeSwatch(color) {
    const swatch = el("span", "swatch");
    paintSwatch(swatch, { id: color.color_id, name: color.color_name, rgb: color.rgb });
    return swatch;
  }

  // Which colors fit, and how many are left over for "+N more".
  // If they don't all fit, the last spot shows "+N more" instead of a color.
  function visibleColors(colors, view) {
    const spots = COLOR_SPOTS[view];
    if (colors.length <= spots) return { shown: colors, hidden: 0 };
    return { shown: colors.slice(0, spots - 1), hidden: colors.length - (spots - 1) };
  }

  // Color sheet: swatches + amounts, "+N more", and the total (calculated here, never stored)
  function makeColorSheet(colors, view) {
    const sheet = el("div", "color-sheet");
    const grid = el("ul", "color-grid");
    const { shown, hidden } = visibleColors(colors, view);

    for (const color of shown) {
      const cell = el("li", "color-cell");
      cell.title = `${color.color_name}: ${formatNumber(color.quantity)}`;
      cell.append(makeSwatch(color), el("span", "color-qty", formatNumber(color.quantity)));
      grid.append(cell);
    }
    if (hidden > 0) {
      grid.append(el("li", "color-more", `+${hidden} more`));
    }

    sheet.append(grid, el("p", "piece-total", "Total: " + formatNumber(sumQuantities(colors))));
    return sheet;
  }

  // Name, design ID and (detailed only) category
  function makePieceInfo(item, view) {
    const info = el("div", "piece-info");
    const name = el("p", "piece-name", item.name);
    name.title = item.name; // full name on hover if it's cut short
    info.append(name, el("p", "piece-design-id", "Design ID: " + item.part_num));
    if (view === "detailed") {
      info.append(el("p", "piece-category", item.category_name || "No category"));
    }
    return info;
  }

  // Tag with the user's alias and comments (detailed only)
  function makeTag(item) {
    const tag = el("div", "piece-tag");
    if (item.alias) {
      const alias = el("p", "piece-alias", item.alias);
      alias.title = item.alias;
      tag.append(alias);
    }
    if (item.comments) {
      const comments = el("p", "piece-comments", item.comments);
      comments.title = item.comments;
      tag.append(comments);
    }
    return tag;
  }

  // One brick box, in the given view ("detailed" or "compact").
  // options.link = false: a plain box that opens nothing (used for the samples on the main page).
  function makeBox(item, view, options = {}) {
    const isLink = options.link !== false;
    const box = el(isLink ? "a" : "div", "brick-box " + view);
    if (isLink) {
      box.href = "register-piece.html?id=" + item.id;
      box.setAttribute("aria-label", item.name + (item.alias ? " (" + item.alias + ")" : ""));
    }

    box.append(
      makeOutline(view),
      el("span", "system-badge", item.part_system || "Other"),
      makeImageFrame(item),
      makeColorSheet(item.colors, view),
      makePieceInfo(item, view)
    );
    if (view === "detailed") {
      box.append(makeTag(item));
    }
    return box;
  }

  // Only makeBox is public; everything else stays inside BrickBox
  return { makeBox };
})();