// inventory.js - the inventory page: banner, toolbar (search, filter, Detailed/Compact,
// total pieces) and the brick box grid.
// Needs auth.js, api.js and brickbox.js loaded first.

// Logged out? Go to the login page.
requireLogin();

const SEARCH_DELAY_MS = 300;      // wait this long after the last keystroke before searching
const VIEW_KEY = "brickbox_view"; // remembers Detailed / Compact in this browser

const list = document.getElementById("inventory-list");
const message = document.getElementById("inventory-message");
const searchInput = document.getElementById("inventory-search");
const viewToggle = document.getElementById("view-toggle");
const totalPieces = document.getElementById("total-pieces");
const filterPopup = document.getElementById("filter-popup");

// ---------- Header ----------

document.getElementById("greeting").textContent = "Hi, " + getUsername();
document.getElementById("logout-btn").addEventListener("click", logout);

// ---------- Brick boxes ----------
// Each box is built by js/brickbox.js (BrickBox.makeBox); its look is in css/brickbox.css.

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
let currentItems = []; // last loaded boxes, so switching views doesn't reload them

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

// Draws the boxes and updates Total Pieces (the sum of every amount in the boxes shown)
function renderBoxes() {
  list.replaceChildren(...currentItems.map((item) => BrickBox.makeBox(item, currentView)));
  const total = currentItems.reduce(
    (sum, item) => sum + item.colors.reduce((boxSum, c) => boxSum + c.quantity, 0),
    0
  );
  totalPieces.textContent = total.toLocaleString("en-US");
}

// Each click switches to the other view
viewToggle.addEventListener("click", () => {
  setView(currentView === "detailed" ? "compact" : "detailed");
});

// ---------- Filter pop-up ----------
// WEEK 2: the filter conditions. For now the pop-up only opens and closes (Esc also closes it).

document.getElementById("filter-btn").addEventListener("click", () => filterPopup.showModal());
document.getElementById("close-filter").addEventListener("click", () => filterPopup.close());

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

    currentItems = items;
    renderBoxes();
    if (items.length === 0) {
      message.textContent = q
        ? "No pieces match your search."
        : "No pieces yet. Click + to add your first one.";
    } else {
      message.textContent = "";
    }
  } catch (err) {
    if (requestNumber !== latestRequest) return;
    currentItems = [];
    renderBoxes();
    message.textContent = err.message;
  }
}

// Search runs automatically after a short pause in typing
let searchTimer;
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadInventory, SEARCH_DELAY_MS);
});

if (isLoggedIn()) {
  setView(currentView); // applies the remembered view to the buttons and the grid
  message.textContent = "Loading...";
  loadInventory();
}