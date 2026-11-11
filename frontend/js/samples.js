// =====================================================================
// samples.js - the "Sample Boxes" row on the main page.
// Shows 8 example brick boxes (real pieces, made-up amounts) that scroll slowly to the left.
// Needs auth.js, common.js and brickbox.js loaded first. No server calls.
// Only built for visitors who aren't logged in (logged-in visitors go straight to their inventory).
//
// Sections (in order):
//   Settings              scrolling speed
//   The sample boxes      the list to edit to change the samples
//   The scrolling row     builds the row and moves it
// =====================================================================

// ---------- Settings ----------

const SPEED_PX_PER_SECOND = 60; // scrolling speed: higher = faster, lower = slower

// ---------- The sample boxes ----------

// Color helper: sampleColor(Rebrickable color id, name, hex code, amount)
const sampleColor = (color_id, color_name, rgb, quantity) => ({ color_id, color_name, rgb, quantity });

// The sample boxes. Same shape as a box from the server, so BrickBox.makeBox can draw them.
// To change the samples, edit this list (design IDs and color ids are Rebrickable's).
// image_url: a picture that was checked to exist on Rebrickable (Nov 11, 2026), so the page
// asks Rebrickable for exactly 8 pictures, once. When changing a sample, check its picture:
// open the address in the browser; it must show the piece.
const SAMPLE_BOXES = [
  {
    name: "Brick 2 x 2", part_num: "3003", image_url: pieceImageUrl("3003", 4), part_system: "Lego", category_name: "Bricks",
    alias: "Square bricks", comments: "For the castle walls",
    colors: [sampleColor(4, "Red", "C91A09", 18), sampleColor(15, "White", "FFFFFF", 12),
             sampleColor(1, "Blue", "0055BF", 6)],
  },
  {
    name: "Technic Beam 1 x 7 Thick", part_num: "32524", image_url: pieceImageUrl("32524", 71), part_system: "Technic",
    category_name: "Technic Beams", alias: "7M beams", comments: "",
    colors: [sampleColor(71, "Light Bluish Gray", "A0A5A9", 10), sampleColor(0, "Black", "05131D", 6),
             sampleColor(72, "Dark Bluish Gray", "6C6E68", 4)],
  },
  {
    name: "Tile 1 x 2 with Groove", part_num: "3069b", image_url: pieceImageUrl("3069b", 4), part_system: "Lego", category_name: "Tiles",
    alias: "Rainbow tiles", comments: "Sorted by color for the mosaic",
    colors: [sampleColor(4, "Red", "C91A09", 40), sampleColor(25, "Orange", "FE8A18", 35),
             sampleColor(14, "Yellow", "F2CD37", 38), sampleColor(27, "Lime", "BBE90B", 20),
             sampleColor(2, "Green", "237841", 31), sampleColor(322, "Medium Azure", "36AEBF", 17),
             sampleColor(1, "Blue", "0055BF", 29), sampleColor(272, "Dark Blue", "0A3463", 12),
             sampleColor(26, "Magenta", "923978", 9), sampleColor(15, "White", "FFFFFF", 50),
             sampleColor(0, "Black", "05131D", 44), sampleColor(71, "Light Bluish Gray", "A0A5A9", 26),
             sampleColor(72, "Dark Bluish Gray", "6C6E68", 21), sampleColor(19, "Tan", "E4CD9E", 15),
             sampleColor(70, "Reddish Brown", "582A12", 11), sampleColor(320, "Dark Red", "720E0F", 8),
             sampleColor(288, "Dark Green", "184632", 6)],
  },
  {
    name: "Duplo Brick 2 x 4", part_num: "3011", image_url: pieceImageUrl("3011", 4), part_system: "Duplo",
    category_name: "Duplo, Quatro and Primo", alias: "Big bricks", comments: "For the little ones",
    colors: [sampleColor(4, "Red", "C91A09", 8), sampleColor(14, "Yellow", "F2CD37", 6),
             sampleColor(2, "Green", "237841", 5)],
  },
  {
    name: "Plate Round 1 x 1", part_num: "4073", image_url: pieceImageUrl("4073", 14), part_system: "Lego",
    category_name: "Plates Round Curved and Dishes", alias: "Studs", comments: "Good for small details",
    colors: [sampleColor(14, "Yellow", "F2CD37", 60), sampleColor(4, "Red", "C91A09", 40),
             sampleColor(71, "Light Bluish Gray", "A0A5A9", 25), sampleColor(-1, "Uncategorized", null, 87)],
  },
  {
    name: "Technic Bush", part_num: "3713", image_url: pieceImageUrl("3713", 71), part_system: "Technic", category_name: "Technic Bushes",
    alias: "Bushes", comments: "Never enough of these",
    colors: [sampleColor(71, "Light Bluish Gray", "A0A5A9", 32), sampleColor(4, "Red", "C91A09", 12)],
  },
  {
    // Check: design ID of the cannon piece (2527 = pirate cannon base). Change if you meant another.
    name: "Minifig Weapon Cannon 2 x 4 Base", part_num: "2527", image_url: pieceImageUrl("2527", 0), part_system: "Lego",
    category_name: "Minifig Accessories", alias: "Cannons", comments: "Pirate ship armament",
    colors: [sampleColor(0, "Black", "05131D", 4)],
  },
  {
    name: "Plate 2 x 6", part_num: "3795", image_url: pieceImageUrl("3795", 2), part_system: "Lego", category_name: "Plates",
    alias: "Long plates", comments: "Green for grass, gray for roads",
    colors: [sampleColor(2, "Green", "237841", 10), sampleColor(72, "Dark Bluish Gray", "6C6E68", 6),
             sampleColor(19, "Tan", "E4CD9E", 4)],
  },
];

const samplesTrack = document.getElementById("samples-track");

// ---------- The scrolling row ----------

// Adds one set of the sample boxes to the row. Sets after the first are hidden from
// screen readers, so the boxes aren't read out more than once.
function addSet(samples, hidden) {
  for (const sample of samples) {
    const box = BrickBox.makeBox(sample, "detailed", { link: false });
    const img = box.querySelector("img");
    // Load right away instead of when on screen: the row moves, and the repeated sets
    // reuse the same 8 pictures, so nothing extra is downloaded
    if (img) img.loading = "eager";
    if (hidden) box.setAttribute("aria-hidden", "true");
    samplesTrack.append(box);
  }
}

// Builds the row and starts it moving.
// How the endless loop works: the set of samples is repeated enough times to always cover
// the panel, even on a wide screen. The row slides left by exactly one set, then jumps back
// to the start. At that moment the next set is exactly where the first one was, so the jump
// can't be seen.
function buildSamples() {
  addSet(SAMPLE_BOXES, false);
  const setWidth = samplesTrack.scrollWidth; // width of one set, including the gaps

  // Enough extra sets to cover the widest possible window, plus one to slide into view
  const extraSets = Math.ceil(Math.max(window.screen.width, window.innerWidth) / setWidth) + 1;
  for (let i = 0; i < extraSets; i++) addSet(SAMPLE_BOXES, true);

  // Visitors whose system asks for less motion: no movement (the row can be scrolled by hand)
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Slide left by one set, at a steady speed, forever
  const animation = samplesTrack.animate(
    [{ transform: "translateX(0)" }, { transform: `translateX(-${setWidth}px)` }],
    { duration: (setWidth / SPEED_PX_PER_SECOND) * 1000, iterations: Infinity, easing: "linear" }
  );

  // Pause while the mouse is over the row, so a box can be read
  const viewport = samplesTrack.parentElement;
  viewport.addEventListener("mouseenter", () => animation.pause());
  viewport.addEventListener("mouseleave", () => animation.play());
}

// Logged-in visitors are being sent to their inventory (index.js), so skip the samples
if (!isLoggedIn()) {
  buildSamples();
}