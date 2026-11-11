// =====================================================================
// common.js - shared tools used by several pages. Like a Java utility class:
// small helpers that any page script can call. Load it after auth.js and api.js,
// and before brickbox.js and the page's own script.
//
// What's in here:
//   Settings     MAX_QUANTITY, SEARCH_DELAY_MS
//   Colors       UNCATEGORIZED_ID, NO_COLOR_ID, DEFAULT_IMAGE_COLOR_ID,
//                isRealColor(colorId), sumQuantities(colors), paintSwatch(square, color)
//   Pictures     pieceImageUrl(designId, colorId), makeImage(src, alt, className)
//                (remembers pictures Rebrickable doesn't have, so they are never asked for twice)
//   Page parts   el(tag, className, text), formatNumber(n)
//   Banner       setupBanner()                      "Hi, name" + Log out (inventory, add/edit)
//   Searching    searchWhileTyping(input, runSearch) runs a search when typing pauses
// =====================================================================

// ---------- Settings ----------

const MAX_QUANTITY = 99999;  // highest amount for one color in one box (the server checks this too)
const SEARCH_DELAY_MS = 300; // wait this long after the last keystroke before searching

// ---------- Colors ----------

// Special color ids in the colors table (Rebrickable's numbering)
const UNCATEGORIZED_ID = -1;        // "Uncategorized": amounts whose color isn't known
const NO_COLOR_ID = 9999;           // "[No Color/Any Color]"
const DEFAULT_IMAGE_COLOR_ID = 71;  // Light Bluish Gray: picture color when a box has no real color

// True for a color that has its own picture (not Uncategorized or No Color)
function isRealColor(colorId) {
  return colorId !== UNCATEGORIZED_ID && colorId !== NO_COLOR_ID;
}

// Total of all amounts in a color list: [{ quantity }, ...] -> number
function sumQuantities(colors) {
  return colors.reduce((sum, c) => sum + c.quantity, 0);
}

// Colors a square. color = { id, name, rgb }, or null to empty it.
// Uncategorized (or a color without a hex code) becomes a gray square with "?".
function paintSwatch(square, color) {
  square.textContent = "";
  square.style.backgroundColor = "";
  square.title = "";
  if (!color) return;
  if (color.id === UNCATEGORIZED_ID || !color.rgb) {
    square.style.backgroundColor = "var(--swatch-unknown)"; // color set in css/theme.css
    square.textContent = "?";
  } else {
    square.style.backgroundColor = "#" + color.rgb;
  }
  square.title = color.name;
}

// ---------- Pictures ----------

// Picture address of a piece in a color. Rebrickable's downloads have no picture links,
// so the address is built from the design ID and a color id
// (hotlinking is allowed by Rebrickable's terms, 5.2).
function pieceImageUrl(designId, colorId) {
  return `https://cdn.rebrickable.com/media/parts/ldraw/${colorId}/${encodeURIComponent(designId)}.png`;
}

// ----- Missing pictures -----
// Rebrickable doesn't have every piece in every color. To use as little of their data as
// possible, every picture that fails to load is remembered in this browser (localStorage),
// together with the date it failed. A remembered picture is shown as "No image" right away,
// without asking Rebrickable again.
// After MISSING_PICTURE_DAYS it is tried once more. This protects against a picture being
// marked missing forever because the internet was down for a moment.
// Pictures that DO load are kept by the browser itself, so they aren't downloaded twice either.

const MISSING_PICTURES_KEY = "brickbox_missing_pictures";
const MISSING_PICTURE_DAYS = 30;

// { "picture address": date it failed (milliseconds) }. Empty if storage is blocked.
const missingPictures = loadMissingPictures();

function loadMissingPictures() {
  try {
    const saved = JSON.parse(localStorage.getItem(MISSING_PICTURES_KEY)) || {};
    const oldest = Date.now() - MISSING_PICTURE_DAYS * 24 * 60 * 60 * 1000;
    // Forget entries that are too old, so those pictures are tried again
    for (const url of Object.keys(saved)) {
      if (saved[url] < oldest) delete saved[url];
    }
    return saved;
  } catch {
    return {};
  }
}

function rememberMissingPicture(url) {
  missingPictures[url] = Date.now();
  try {
    localStorage.setItem(MISSING_PICTURES_KEY, JSON.stringify(missingPictures));
  } catch {
    // storage blocked: only remembered until the page is closed
  }
}

// The gray "No image" box shown instead of a missing picture
function makeNoImage(className) {
  return el("div", className + " image-placeholder", "No image");
}

// A picture that turns into a gray "No image" box if it can't be loaded.
// A picture already known to be missing is not requested at all.
// Pictures off screen are only loaded when scrolled to ("lazy").
function makeImage(src, alt, className) {
  if (src in missingPictures) return makeNoImage(className);

  const img = document.createElement("img");
  img.className = className;
  img.src = src;
  img.alt = alt;
  img.loading = "lazy";
  img.addEventListener(
    "error",
    () => {
      rememberMissingPicture(src);
      img.replaceWith(makeNoImage(className));
    },
    { once: true }
  );
  return img;
}

// ---------- Page parts ----------

// Creates an element with a class and (optional) text.
// textContent is used, never innerHTML, so text typed by users can't inject HTML.
function el(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// Numbers shown as 1,234 (English interface)
function formatNumber(n) {
  return n.toLocaleString("en-US");
}

// ---------- Banner ----------

// The banner of the logged-in pages: "Hi, username" and the Log out button.
// Needs an element with id "greeting" and a button with id "logout-btn".
function setupBanner() {
  document.getElementById("greeting").textContent = "Hi, " + getUsername();
  document.getElementById("logout-btn").addEventListener("click", logout);
}

// ---------- Searching ----------

// Runs runSearch() when the user stops typing in the input for SEARCH_DELAY_MS.
// Returns a function that runs the search right away (for example when Enter is pressed).
function searchWhileTyping(input, runSearch) {
  let timer;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(runSearch, SEARCH_DELAY_MS);
  });
  return function searchNow() {
    clearTimeout(timer);
    runSearch();
  };
}