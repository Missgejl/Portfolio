const menuButton = document.querySelector(".menu-toggle");
const menuCloseButton = document.querySelector(".menu-close");
const navigation = document.querySelector(".primary-navigation");
const siteHeader = document.querySelector(".site-header");

function setMenuOpen(isOpen, returnFocus = false) {
  menuButton.setAttribute("aria-expanded", String(isOpen));
  menuButton.setAttribute("aria-label", isOpen ? "Luk menu" : "Åbn menu");
  navigation.classList.toggle("is-open", isOpen);
  siteHeader.classList.toggle("menu-open", isOpen);

  if (isOpen) {
    const firstNavigationLink = navigation.querySelector('a[href="#projekter"], a[href*="projects/index.html"], a[href="index.html#projekter"]');
    firstNavigationLink?.focus();
  } else if (returnFocus) {
    menuButton.focus();
  }
}

menuButton.addEventListener("click", () => {
  const isOpen = menuButton.getAttribute("aria-expanded") === "true";
  setMenuOpen(!isOpen);
});

menuCloseButton.addEventListener("click", () => {
  setMenuOpen(false, true);
});

navigation.addEventListener("click", (event) => {
  if (event.target.closest("a")) setMenuOpen(false);
});

document.addEventListener("pointerdown", (event) => {
  const isOpen = menuButton.getAttribute("aria-expanded") === "true";
  const clickedMenu = navigation.contains(event.target) || menuButton.contains(event.target);
  if (isOpen && !clickedMenu) setMenuOpen(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
    setMenuOpen(false, true);
  }
});

// Skalér kun visningen af streggrafikken vandret, så endepunkterne ligger
// uden for browserens synlige område. Selve SVG-filerne forbliver uændrede.
const lineImages = document.querySelectorAll(
  ".art-top-right, .art-projects img, .art-footer img, .mobile-art-top, .mobile-art-projects, .mobile-art-skills"
);

function readLinePoints(svgText) {
  const svg = new DOMParser().parseFromString(svgText, "image/svg+xml");
  const viewBox = svg.querySelector("svg")?.getAttribute("viewBox")?.split(/\s+/).map(Number);
  const path = svg.querySelector("path")?.getAttribute("d");
  const start = path?.match(/^\s*M\s*(-?[\d.]+)[,\s]+(-?[\d.]+)/i);
  const coordinates = path?.match(/-?[\d.]+(?:e[-+]?\d+)?/gi)?.map(Number);

  if (!viewBox || viewBox.length !== 4 || !start || !coordinates || coordinates.length < 4) {
    return null;
  }

  return {
    viewBox,
    endpoints: [
      [Number(start[1]), Number(start[2])],
      coordinates.slice(-2)
    ]
  };
}

function getScreenPoint(image, point, viewBox) {
  const localX = (point[0] - viewBox[0]) * image.clientWidth / viewBox[2];
  const localY = (point[1] - viewBox[1]) * image.clientHeight / viewBox[3];
  const transform = getComputedStyle(image).transform;
  const matrix = transform === "none" ? new DOMMatrixReadOnly() : new DOMMatrixReadOnly(transform);
  const transformed = new DOMPoint(
    localX - image.clientWidth / 2,
    localY - image.clientHeight / 2
  ).matrixTransform(matrix);
  const bounds = image.getBoundingClientRect();

  return {
    x: bounds.left + bounds.width / 2 + transformed.x,
    y: bounds.top + bounds.height / 2 + transformed.y
  };
}

async function prepareLineImage(image) {
  image.style.setProperty("--line-x-scale", "1");

  try {
    const response = await fetch(image.src);
    if (!response.ok) throw new Error("SVG-stregen kunne ikke læses.");
    const points = readLinePoints(await response.text());
    if (!points) throw new Error("SVG-stregens endepunkter kunne ikke læses.");
    return { image, points };
  } catch {
    // Streggrafikken beholder sin standardstørrelse, hvis siden åbnes direkte fra fil.
    image.style.setProperty("--line-x-scale", "1.08");
    return null;
  }
}

function keepLineEndsBeyondViewport(lines) {
  const viewportWidth = document.documentElement.clientWidth;
  const bleed = 24;

  lines.forEach(({ image }) => image.style.setProperty("--line-x-scale", "1"));

  lines.forEach(({ image, points }) => {
    if (!points || !image.getClientRects().length) return;

    const artboard = image.closest(".desktop-art, .mobile-art");
    const artBounds = artboard.getBoundingClientRect();
    const imageBounds = image.getBoundingClientRect();
    const centerX = imageBounds.left + imageBounds.width / 2;
    let scale = 1;

    points.endpoints.forEach((endpoint) => {
      const point = getScreenPoint(image, endpoint, points.viewBox);
      const verticallyVisible = point.y >= artBounds.top + bleed && point.y <= artBounds.bottom - bleed;
      if (!verticallyVisible) return;

      if (point.x < centerX && point.x > -bleed) {
        scale = Math.max(scale, (centerX + bleed) / (centerX - point.x));
      } else if (point.x >= centerX && point.x < viewportWidth + bleed) {
        scale = Math.max(scale, (viewportWidth + bleed - centerX) / (point.x - centerX));
      }
    });

    image.style.setProperty("--line-x-scale", scale.toFixed(3));
  });
}

Promise.all([...lineImages].map(prepareLineImage)).then((results) => {
  const lines = results.filter(Boolean);
  keepLineEndsBeyondViewport(lines);

  let resizeFrame;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => keepLineEndsBeyondViewport(lines));
  });
});
