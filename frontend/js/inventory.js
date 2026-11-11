// =====================================================================
// inventory.js - the inventory page (the FRONTEND file).
// (Not to be confused with backend/routes/inventory.js, the server side.)
// Needs auth.js, api.js, common.js and brickbox.js loaded first.
//
// Sections (in order):
//   Settings and elements
//   Detailed / Compact switch   remembered in this browser
//   Drawing the boxes           the grid and Total Pieces
//   Filter pop-up               (only opens and closes for now)
//   Loading and searching       gets the boxes from the server
//   Start                       what runs when the page opens
// =====================================================================

// Logged out? Go to the login page.
requireLogin();

// ---------- Settings and elements ----------

const VIEW_KEY = "brickbox_view"; // remembers Detailed / Compact in this browser

const list = document.getElementById("inventory-list");
const message = document.getElementById("inventory-message");
const searchInput = document.getElementById("inventory-search");
const viewToggle = document.getElementById("view-toggle");
const totalPieces = document.getElementById("total-pieces");
const filterPopup = document.getElementById("filter-popup");

let currentItems = []; // last loaded boxes, so switching views doesn't reload them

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

// ---------- Drawing the boxes ----------
// Each box is built by js/brickbox.js (BrickBox.makeBox); its look is in css/brickbox.css.

// Draws the boxes and updates Total Pieces (the sum of every amount in the boxes shown)
function renderBoxes() {
  list.replaceChildren(...currentItems.map((item) => BrickBox.makeBox(item, currentView)));
  const total = currentItems.reduce((sum, item) => sum + sumQuantities(item.colors), 0);
  totalPieces.textContent = formatNumber(total);
}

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
searchWhileTyping(searchInput, loadInventory);

// ---------- Start ----------

setupBanner();

if (isLoggedIn()) {
  setView(currentView); // applies the remembered view to the buttons and the grid
  message.textContent = "Loading...";
  loadInventory();
}