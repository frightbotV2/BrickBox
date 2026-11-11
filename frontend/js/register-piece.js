// register-piece.js - the add / edit page.
//   register-piece.html        -> add mode: search a piece, add colors, save
//   register-piece.html?id=N   -> edit mode: open box N, change colors/alias/comments, save or delete
// Needs auth.js and api.js loaded first.

// Logged out? Go to the login page.
requireLogin();

const MAX_QUANTITY = 99999;
const SEARCH_DELAY_MS = 300;
const UNCATEGORIZED_ID = -1;
const NO_COLOR_ID = 9999;        // "[No Color/Any Color]"
const DEFAULT_IMAGE_COLOR = 71;  // Light Bluish Gray

// Edit mode if the address has ?id=...
const editId = new URLSearchParams(window.location.search).get("id");
const isEditMode = editId !== null;

// ---------- Page state ----------

let selectedPartId = null;        // add mode: the chosen catalog piece
let selectedPartNum = null;       // its design ID (for the picture)
const colorsByName = new Map();   // "red" -> { id, name, rgb }
// Colors in this box: color id -> { color: { id, name, rgb }, quantity }.
// A Map keeps the order colors were added in.
const addedColors = new Map();

// ---------- Elements ----------

const byId = (id) => document.getElementById(id);

const pageTitle = byId("page-title");
const pageError = byId("page-error");
const layout = byId("piece-layout");

const searchSection = byId("search-section");
const searchInput = byId("piece-search");
const searchStatus = byId("search-status");
const searchResults = byId("search-results");

const form = byId("register-piece-form");
const preview = byId("piece-preview");
const formError = byId("form-error");
const saveBtn = byId("save-btn");
const deleteBtn = byId("delete-btn");

const colorSearch = byId("color-search");
const colorAmount = byId("color-amount");
const colorSample = byId("color-sample-box");
const colorError = byId("color-error");
const colorList = byId("added-colors-list");
const noColorsMessage = byId("no-colors-message");

// ---------- Helpers ----------

// Creates an element with a class and (optional) text. textContent, never innerHTML.
function el(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// TODO week 2: share this with js/inventory.js instead of repeating it.
// Rebrickable picture address, built from a color id and the design ID.
function imageUrl(partNum, colorId) {
  return `https://cdn.rebrickable.com/media/parts/ldraw/${colorId}/${encodeURIComponent(partNum)}.png`;
}

// A picture that turns into the "No image" placeholder if it can't be loaded
function makeImage(src, alt, className) {
  const img = document.createElement("img");
  img.className = className;
  img.src = src;
  img.alt = alt;
  img.loading = "lazy";
  img.addEventListener(
    "error",
    () => img.replaceWith(el("div", className + " image-placeholder", "No image")),
    { once: true }
  );
  return img;
}

// Colors a square: the color's hex code, or gray "?" for Uncategorized, or empty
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

// The first added color that has a real picture (not Uncategorized / No Color)
function firstRealColorId() {
  for (const id of addedColors.keys()) {
    if (id !== UNCATEGORIZED_ID && id !== NO_COLOR_ID) return id;
  }
  return DEFAULT_IMAGE_COLOR;
}

// Shows the chosen piece's picture, in the box's first color
function updatePreview() {
  if (!selectedPartNum) return;
  preview.replaceChildren(
    makeImage(imageUrl(selectedPartNum, firstRealColorId()), byId("name").value, "preview-image")
  );
}

// Fills the locked piece fields from catalog / box data
function fillPieceFields(piece) {
  byId("system").value = piece.part_system || "Other";
  byId("name").value = piece.name;
  byId("design-id").value = piece.part_num;
  byId("category").value = piece.category_name || "No category";
  selectedPartNum = piece.part_num;
}

// ---------- Part search (add mode) ----------

let latestSearch = 0; // ignore answers to older searches

async function searchParts() {
  const q = searchInput.value.trim();
  const searchNumber = ++latestSearch;

  if (!q) {
    searchResults.replaceChildren();
    searchStatus.textContent = "";
    return;
  }

  searchStatus.textContent = "Searching...";
  try {
    const data = await apiRequest("GET", "/parts/search?q=" + encodeURIComponent(q));
    if (searchNumber !== latestSearch) return;

    searchResults.replaceChildren(...data.results.map(makeSearchResult));
    if (data.total === 0) {
      searchStatus.textContent = "No pieces found.";
    } else if (data.total > data.results.length) {
      searchStatus.textContent =
        `Showing ${data.results.length} of ${data.total.toLocaleString("en-US")} results. Refine your search.`;
    } else {
      searchStatus.textContent = `Showing ${data.total} result${data.total === 1 ? "" : "s"}.`;
    }
  } catch (err) {
    if (searchNumber !== latestSearch) return;
    searchResults.replaceChildren();
    searchStatus.textContent = err.message;
  }
}

// One search result: picture, name, design ID. Clicking it chooses the piece.
function makeSearchResult(part) {
  const item = el("li");
  const button = el("button", "search-result");
  button.type = "button";
  button.append(
    makeImage(imageUrl(part.part_num, DEFAULT_IMAGE_COLOR), part.name, "result-image"),
    el("span", "result-name", part.name),
    el("span", "result-design-id", "Design ID: " + part.part_num)
  );
  button.addEventListener("click", () => selectPart(part));
  item.append(button);
  return item;
}

function selectPart(part) {
  selectedPartId = part.id;
  fillPieceFields(part);
  updatePreview();
  searchResults.replaceChildren();
  searchStatus.textContent = "Selected: " + part.name;
  formError.textContent = "";
}

// Runs after a short pause in typing, or right away with Enter
let searchTimer;
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(searchParts, SEARCH_DELAY_MS);
});
searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    clearTimeout(searchTimer);
    searchParts();
  }
});

// ---------- Colors ----------

async function loadColors() {
  try {
    const colors = await apiRequest("GET", "/colors"); // Uncategorized comes first
    const datalist = byId("lego-colors-list");
    for (const color of colors) {
      colorsByName.set(color.name.toLowerCase(), color);
      const option = document.createElement("option");
      option.value = color.name;
      datalist.append(option);
    }
  } catch (err) {
    colorError.textContent = err.message;
  }
}

function findTypedColor() {
  return colorsByName.get(colorSearch.value.trim().toLowerCase()) || null;
}

// The preview square follows what's typed in the color box
colorSearch.addEventListener("input", () => paintSwatch(colorSample, findTypedColor()));

function addColor() {
  colorError.textContent = "";
  const color = findTypedColor();
  const quantity = Number(colorAmount.value);

  if (!color) {
    colorError.textContent = "Choose a color from the list.";
    return;
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
    colorError.textContent = "Amount must be a whole number from 1 to 99,999.";
    return;
  }
  if (addedColors.has(color.id)) {
    colorError.textContent = `${color.name} is already added. Change its amount below.`;
    return;
  }

  addedColors.set(color.id, { color, quantity });
  renderColors();
  colorSearch.value = "";
  colorAmount.value = "";
  paintSwatch(colorSample, null);
  colorSearch.focus();
}

byId("add-color-btn").addEventListener("click", addColor);
colorAmount.addEventListener("keydown", (event) => {
  if (event.key === "Enter") addColor();
});

// Redraws the list of added colors
function renderColors() {
  colorList.replaceChildren();
  for (const [id, entry] of addedColors) {
    const row = el("li", "added-color-row");

    const square = el("span", "swatch");
    paintSwatch(square, entry.color);

    const amount = document.createElement("input");
    amount.type = "number";
    amount.min = "0";
    amount.max = String(MAX_QUANTITY);
    amount.step = "1";
    amount.value = entry.quantity;
    amount.className = "added-color-amount";
    amount.setAttribute("aria-label", entry.color.name + " amount");
    amount.addEventListener("change", () => changeQuantity(id, amount));

    // No remove button: setting the amount to 0 removes the color
    row.append(square, el("span", "added-color-name", entry.color.name), amount);
    colorList.append(row);
  }
  noColorsMessage.hidden = addedColors.size > 0;
  updatePreview();
}

// An amount typed in the list: 0 (or empty) removes the color
function changeQuantity(id, input) {
  if (!addedColors.has(id)) return; // already removed (late event from an old row)
  colorError.textContent = "";
  const quantity = Number(input.value);
  if (input.value.trim() === "" || quantity === 0) {
    removeColor(id);
    return;
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
    colorError.textContent = "Amount must be a whole number from 0 to 99,999.";
    input.value = addedColors.get(id).quantity; // put the old amount back
    return;
  }
  addedColors.get(id).quantity = quantity;
}

// Removing the last color of a saved box deletes the box (after asking)
function removeColor(id) {
  if (!addedColors.has(id)) return; // already removed
  if (isEditMode && addedColors.size === 1) {
    if (confirm("This is the last color. Removing it deletes the whole box. Delete it?")) {
      deleteBox();
    } else {
      renderColors(); // puts the old amount back in the field
    }
    return;
  }
  addedColors.delete(id);
  renderColors();
}

// ---------- Save, cancel, delete ----------

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  formError.textContent = "";

  if (!isEditMode && selectedPartId === null) {
    formError.textContent = "Search for a piece and choose it first.";
    return;
  }
  if (addedColors.size === 0) {
    formError.textContent = "Add at least one color amount.";
    return;
  }

  const body = {
    alias: byId("alias").value,
    comments: byId("comments").value,
    colors: [...addedColors.values()].map((entry) => ({
      color_id: entry.color.id,
      quantity: entry.quantity,
    })),
  };

  saveBtn.disabled = true;
  try {
    if (isEditMode) {
      await apiRequest("PUT", "/inventory/" + encodeURIComponent(editId), body);
    } else {
      body.part_id = selectedPartId;
      await apiRequest("POST", "/inventory", body);
    }
    window.location.href = "inventory.html";
  } catch (err) {
    if (err.status === 409 && err.data.existing_id) {
      // "You already have this piece" + a link to that box
      const link = el("a", "", "Open that box");
      link.href = "register-piece.html?id=" + err.data.existing_id;
      formError.replaceChildren(err.message + ". ", link);
    } else {
      formError.textContent = err.message;
    }
  } finally {
    saveBtn.disabled = false;
  }
});

// WEEK 2: ask "Discard your changes?" when something changed
byId("back-btn").addEventListener("click", () => {
  window.location.href = "inventory.html";
});

async function deleteBox() {
  try {
    await apiRequest("DELETE", "/inventory/" + encodeURIComponent(editId));
    window.location.href = "inventory.html";
  } catch (err) {
    formError.textContent = err.message;
  }
}

deleteBtn.addEventListener("click", () => {
  if (confirm("Delete this piece and all its colors from your inventory?")) {
    deleteBox();
  }
});

// ---------- Edit mode ----------

async function loadBox() {
  try {
    const box = await apiRequest("GET", "/inventory/" + encodeURIComponent(editId));
    fillPieceFields(box);
    byId("alias").value = box.alias || "";
    byId("comments").value = box.comments || "";
    for (const c of box.colors) {
      addedColors.set(c.color_id, {
        color: { id: c.color_id, name: c.color_name, rgb: c.rgb },
        quantity: c.quantity,
      });
    }
    renderColors();
  } catch (err) {
    pageError.textContent = err.message; // e.g. "Piece not found"
    layout.hidden = true;
  }
}

// ---------- Start ----------

byId("greeting").textContent = "Hi, " + getUsername();
byId("logout-btn").addEventListener("click", logout);

if (isLoggedIn()) {
  loadColors();
  if (isEditMode) {
    pageTitle.textContent = "Edit piece";
    document.title = "BrickBox - Edit piece";
    searchSection.hidden = true;
    deleteBtn.hidden = false;
    loadBox();
  }
}