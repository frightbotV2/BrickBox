// =====================================================================
// inventory.js - the inventory page (the FRONTEND file).
// (Not to be confused with backend/routes/inventory.js, the server side.)
// Needs auth.js, api.js, common.js and brickbox.js loaded first.
//
// Sections (in order):
//   Settings and elements
//   Detailed / Compact switch   remembered in this browser
//   Filter and sort             which boxes are shown, and in what order
//   Drawing the boxes           the grid, Total Pieces and messages
//   Filter pop-up               opening, closing, Reset
//   Loading and searching       gets the boxes from the server
//   Start                       what runs when the page opens
// =====================================================================

// Logged out? Go to the login page.
requireLogin();

// ---------- Settings and elements ----------

const VIEW_KEY = "brickbox_view"; // remembers Detailed / Compact in this browser

// Systems with their own checkbox in the Filter pop-up. Any other value counts as "Other".
const FILTER_SYSTEMS = ["Lego", "Technic", "Duplo", "Modulex"];

const list = document.getElementById("inventory-list");
const message = document.getElementById("inventory-message");
const searchInput = document.getElementById("inventory-search");
const viewToggle = document.getElementById("view-toggle");
const totalPieces = document.getElementById("total-pieces");
const filterButton = document.getElementById("filter-btn");
const filterPopup = document.getElementById("filter-popup");
const filterForm = document.getElementById("filter-form");
const sortBy = document.getElementById("sort-by");
const sortAscLabel = document.getElementById("sort-asc-label");
const sortDescLabel = document.getElementById("sort-desc-label");

let loadedItems = []; // boxes from the last load (after search), so redraws don't reload them
let loadMessage = ""; // message from the last load: "No pieces yet", an error, or nothing

// ---------- Detailed / Compact switch ----------

// The choice is kept in this browser only. If storage is blocked, it just falls back to Detailed.
function loadView() {
  try {
    return localStorage.getItem(VIEW_KEY) === "compact" ? "compact" : "detailed";
  } catch {
    return "detailed";
  }
}

let currentView = loadView();

function setView(view) {
  currentView = view;
  try {
    localStorage.setItem(VIEW_KEY, view);
  } catch {
    // storage blocked: the choice just isn't remembered
  }
  // Highlight the current view inside the button
  for (const option of viewToggle.querySelectorAll(".view-option")) {
    option.classList.toggle("active", option.dataset.view === view);
  }
  viewToggle.setAttribute("aria-label", `Switch view (now: ${view === "detailed" ? "Detailed" : "Compact"})`);
  list.className = "view-" + view;
  renderBoxes();
}

// Each click switches to the other view
viewToggle.addEventListener("click", () => {
  setView(currentView === "detailed" ? "compact" : "detailed");
});

// ---------- Filter and sort ----------
// Works on the boxes already in the browser: no new server or picture requests.
// The choices are not remembered: every visit starts with all systems, sorted by name A to Z.

// The system a box counts as in the filter
function systemOf(item) {
  return FILTER_SYSTEMS.includes(item.part_system) ? item.part_system : "Other";
}

// The systems whose checkbox is ticked, e.g. ["Lego", "Technic"]
function checkedSystems() {
  return [...filterForm.querySelectorAll('input[name="system"]:checked')].map((box) => box.value);
}

// Compares text the way people expect: "Brick 2 x 4" before "Brick 2 x 10", capitals ignored
function compareText(a, b) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

// One compare function per "Sort by" choice (like a Java Comparator), smallest first
const SORTERS = {
  name: (a, b) => compareText(a.name, b.name),
  part_num: (a, b) => compareText(a.part_num, b.part_num),
  total: (a, b) => sumQuantities(a.colors) - sumQuantities(b.colors),
  created_at: (a, b) => new Date(a.created_at) - new Date(b.created_at),
};

// The words next to the two order buttons, per "Sort by" choice: [up, down]
const ORDER_LABELS = {
  name: ["A to Z", "Z to A"],
  part_num: ["A to Z", "Z to A"],
  total: ["Fewest first", "Most first"],
  created_at: ["Oldest first", "Newest first"],
};

function updateOrderLabels() {
  const [up, down] = ORDER_LABELS[sortBy.value];
  sortAscLabel.textContent = up;
  sortDescLabel.textContent = down;
}

// The boxes to show: only ticked systems, in the chosen order.
// Equal boxes (for example the same total) are put in name order.
function visibleItems() {
  const systems = checkedSystems();
  const compare = SORTERS[sortBy.value];
  const direction = filterForm.elements["sort-order"].value === "desc" ? -1 : 1;

  return loadedItems
    .filter((item) => systems.includes(systemOf(item)))
    .sort((a, b) => compare(a, b) * direction || compareText(a.name, b.name));
}

// The Filter button gets a green outline while some systems are hidden,
// so a shorter list is never a surprise
function updateFilterButton() {
  const hiding = checkedSystems().length < FILTER_SYSTEMS.length + 1; // +1 for "Other"
  filterButton.classList.toggle("filter-on", hiding);
  filterButton.setAttribute("aria-label", hiding ? "Filter (some systems hidden)" : "Filter");
}

// ---------- Drawing the boxes ----------
// Each box is built by js/brickbox.js (BrickBox.makeBox); its look is in css/brickbox.css.

// Draws the shown boxes, updates Total Pieces (the sum of every amount in the boxes shown)
// and the message under the toolbar
function renderBoxes() {
  const shown = visibleItems();
  list.replaceChildren(...shown.map((item) => BrickBox.makeBox(item, currentView)));
  const total = shown.reduce((sum, item) => sum + sumQuantities(item.colors), 0);
  totalPieces.textContent = formatNumber(total);

  if (loadedItems.length > 0 && shown.length === 0) {
    message.textContent = "No pieces match your filter.";
  } else {
    message.textContent = loadMessage;
  }
}

// ---------- Filter pop-up ----------
// Every change is applied right away; Esc or Close closes the pop-up.

filterButton.addEventListener("click", () => filterPopup.showModal());
document.getElementById("close-filter").addEventListener("click", () => filterPopup.close());

filterForm.addEventListener("change", () => {
  updateOrderLabels();
  updateFilterButton();
  renderBoxes();
});

// Enter inside the pop-up must not reload the page
filterForm.addEventListener("submit", (event) => event.preventDefault());

// Reset: back to all systems, sorted by name A to Z (the ticks written in inventory.html)
document.getElementById("reset-filter").addEventListener("click", () => {
  filterForm.reset();
  updateOrderLabels();
  updateFilterButton();
  renderBoxes();
});

// ---------- Loading and searching ----------

// Each load gets a number. If an older search answers after a newer one,
// its result is ignored, so the grid always matches what's typed in the box.
let latestRequest = 0;

async function loadInventory() {
  const q = searchInput.value.trim();
  const requestNumber = ++latestRequest;

  try {
    const path = q ? "/inventory?q=" + encodeURIComponent(q) : "/inventory";
    const items = await apiRequest("GET", path);
    if (requestNumber !== latestRequest) return;

    loadedItems = items;
    if (items.length === 0) {
      loadMessage = q ? "No pieces match your search." : "No pieces yet. Click + to add your first one.";
    } else {
      loadMessage = "";
    }
  } catch (err) {
    if (requestNumber !== latestRequest) return;
    loadedItems = [];
    loadMessage = err.message;
  }
  renderBoxes();
}

// Search runs automatically after a short pause in typing
searchWhileTyping(searchInput, loadInventory);

// ---------- Start ----------

setupBanner();

if (isLoggedIn()) {
  updateOrderLabels();
  setView(currentView); // applies the remembered view to the buttons and the grid
  message.textContent = "Loading...";
  loadInventory();
}