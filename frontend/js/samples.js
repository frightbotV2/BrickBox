// samples.js - the "Sample Boxes" row on the main page.
// Shows 8 example brick boxes (real pieces, made-up amounts) that scroll slowly to the left.
// Needs brickbox.js loaded first. Works without logging in: no server calls.

const SPEED_PX_PER_SECOND = 60; // scrolling speed: higher = faster, lower = slower
const IMAGE_CHECK_MS = 8000;    // a picture that hasn't loaded after 8 seconds counts as missing

// Rebrickable doesn't have a picture of every piece in every color. Each box tries its own
// colors first, then these common ones (Rebrickable color ids):
// Light Bluish Gray, Black, White, Red, Blue, Yellow, Dark Bluish Gray
const FALLBACK_PICTURE_COLORS = [71, 0, 15, 4, 1, 14, 72];

// Color helper: sampleColor(Rebrickable color id, name, hex code, amount)
const sampleColor = (color_id, color_name, rgb, quantity) => ({ color_id, color_name, rgb, quantity });

// The sample boxes. Same shape as a box from the server, so BrickBox.makeBox can draw them.
// To change the samples, edit this list (design IDs and color ids are Rebrickable's).
const SAMPLE_BOXES = [
  {
    name: "Brick 2 x 2", part_num: "3003", part_system: "Lego", category_name: "Bricks",
    alias: "Square bricks", comments: "For the castle walls",
    colors: [sampleColor(4, "Red", "C91A09", 18), sampleColor(15, "White", "FFFFFF", 12),
             sampleColor(1, "Blue", "0055BF", 6)],
  },
  {
    name: "Technic Beam 1 x 7 Thick", part_num: "32524", part_system: "Technic",
    category_name: "Technic Beams", alias: "7M beams", comments: "",
    colors: [sampleColor(71, "Light Bluish Gray", "A0A5A9", 10), sampleColor(0, "Black", "05131D", 6),
             sampleColor(72, "Dark Bluish Gray", "6C6E68", 4)],
  },
  {
    name: "Tile 1 x 2 with Groove", part_num: "3069b", part_system: "Lego", category_name: "Tiles",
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
    name: "Duplo Brick 2 x 4", part_num: "3011", part_system: "Duplo",
    category_name: "Duplo, Quatro and Primo", alias: "Big bricks", comments: "For the little ones",
    colors: [sampleColor(4, "Red", "C91A09", 8), sampleColor(14, "Yellow", "F2CD37", 6),
             sampleColor(2, "Green", "237841", 5)],
  },
  {
    name: "Plate Round 1 x 1", part_num: "4073", part_system: "Lego",
    category_name: "Plates Round Curved and Dishes", alias: "Studs", comments: "Good for small details",
    colors: [sampleColor(14, "Yellow", "F2CD37", 60), sampleColor(4, "Red", "C91A09", 40),
             sampleColor(71, "Light Bluish Gray", "A0A5A9", 25), sampleColor(-1, "Uncategorized", null, 87)],
  },
  {
    name: "Technic Bush", part_num: "3713", part_system: "Technic", category_name: "Technic Bushes",
    alias: "Bushes", comments: "Never enough of these",
    colors: [sampleColor(71, "Light Bluish Gray", "A0A5A9", 32), sampleColor(4, "Red", "C91A09", 12)],
  },
  {
    // Check: design ID of the cannon piece (2527 = pirate cannon base). Change if you meant another.
    name: "Minifig Weapon Cannon 2 x 4 Base", part_num: "2527", part_system: "Lego",
    category_name: "Minifig Accessories", alias: "Cannons", comments: "Pirate ship armament",
    colors: [sampleColor(0, "Black", "05131D", 4)],
  },
  {
    name: "Plate 2 x 6", part_num: "3795", part_system: "Lego", category_name: "Plates",
    alias: "Long plates", comments: "Green for grass, gray for roads",
    colors: [sampleColor(2, "Green", "237841", 10), sampleColor(72, "Dark Bluish Gray", "6C6E68", 6),
             sampleColor(19, "Tan", "E4CD9E", 4)],
  },
];

const samplesTrack = document.getElementById("samples-track");

// ---------- Pictures ----------

// Tries to load a picture. Resolves true if it loads, false if it fails or takes too long.
// (Like a Java Future<Boolean>: the answer arrives later, without freezing the page.)
function pictureLoads(url) {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve(false), IMAGE_CHECK_MS);
    img.onload = () => { clearTimeout(timer); resolve(true); };
    img.onerror = () => { clearTimeout(timer); resolve(false); };
    img.src = url;
  });
}

// Finds a working picture for one sample: its own colors first, then the fallback colors.
// Tries one color at a time and stops at the first that loads.
// Returns the picture address, or null (the box then shows "No image").
async function findPicture(sample) {
  const ownColors = sample.colors.map((c) => c.color_id).filter((id) => id >= 0 && id !== 9999);
  const colorIds = [...new Set([...ownColors, ...FALLBACK_PICTURE_COLORS])];
  for (const colorId of colorIds) {
    const url = `https://cdn.rebrickable.com/media/parts/ldraw/${colorId}/${encodeURIComponent(sample.part_num)}.png`;
    if (await pictureLoads(url)) return url;
  }
  return null;
}

// ---------- The scrolling row ----------

// Adds one set of the sample boxes to the row. Sets after the first are hidden from
// screen readers, so the boxes aren't read out more than once.
function addSet(samples, hidden) {
  for (const sample of samples) {
    const box = BrickBox.makeBox(sample, "detailed", { link: false });
    const img = box.querySelector("img");
    if (img) img.loading = "eager"; // already downloaded by the check, show it right away
    if (hidden) box.setAttribute("aria-hidden", "true");
    samplesTrack.append(box);
  }
}

// Builds the row and starts it moving.
// How the endless loop works: the set of samples is repeated enough times to always cover
// the panel, even on a wide screen. The row slides left by exactly one set, then jumps back
// to the start. At that moment the next set is exactly where the first one was, so the jump
// can't be seen.
async function buildSamples() {
  // Find every box's picture (all boxes at the same time)
  const pictures = await Promise.all(SAMPLE_BOXES.map(findPicture));
  const samples = SAMPLE_BOXES.map((sample, i) =>
    pictures[i] ? { ...sample, image_url: pictures[i] } : sample
  );

  addSet(samples, false);
  const setWidth = samplesTrack.scrollWidth; // width of one set, including the gaps

  // Enough extra sets to cover the widest possible window, plus one to slide into view
  const extraSets = Math.ceil(Math.max(window.screen.width, window.innerWidth) / setWidth) + 1;
  for (let i = 0; i < extraSets; i++) addSet(samples, true);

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

buildSamples();