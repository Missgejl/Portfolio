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
    const firstNavigationLink = navigation.querySelector('a:not(.menu-brand)');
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

const backToTopButton = document.querySelector(".back-to-top");

if (backToTopButton) {
  const updateBackToTopVisibility = () => {
    backToTopButton.hidden = window.scrollY < 400;
  };

  window.addEventListener("scroll", updateBackToTopVisibility, { passive: true });
  updateBackToTopVisibility();

  backToTopButton.addEventListener("click", () => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  });
}

const projectImages = document.querySelectorAll(
  ".project-detail-page .detail-main-media img, .project-detail-page .detail-support img"
);

if (projectImages.length) {
  const lightbox = document.createElement("div");
  lightbox.className = "image-lightbox";
  lightbox.setAttribute("role", "dialog");
  lightbox.setAttribute("aria-modal", "true");
  lightbox.setAttribute("aria-label", "Billede i stor visning");
  lightbox.hidden = true;
  lightbox.innerHTML = `
    <button class="image-lightbox__close" type="button" aria-label="Luk billedvisning">
      <span aria-hidden="true">×</span>
    </button>
    <img class="image-lightbox__image" alt="">
  `;
  document.body.append(lightbox);

  const closeButton = lightbox.querySelector(".image-lightbox__close");
  const lightboxImage = lightbox.querySelector(".image-lightbox__image");
  let activeImage = null;
  let pageScrollY = 0;
  let previousHtmlOverflow = "";
  let previousBodyOverflow = "";
  let backgroundInertStates = [];

  function openLightbox(image) {
    activeImage = image;
    lightboxImage.src = image.dataset.lightboxSrc || image.currentSrc || image.src;
    lightboxImage.alt = image.alt;
    lightbox.classList.toggle("image-lightbox--scrollable", image.dataset.lightboxScrollable === "true");
    pageScrollY = window.scrollY;
    previousHtmlOverflow = document.documentElement.style.overflow;
    previousBodyOverflow = document.body.style.overflow;
    backgroundInertStates = [...document.body.children]
      .filter((element) => element !== lightbox)
      .map((element) => [element, element.inert]);

    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    backgroundInertStates.forEach(([element]) => { element.inert = true; });
    lightbox.hidden = false;
    closeButton.focus();
  }

  function closeLightbox() {
    if (lightbox.hidden) return;

    lightbox.hidden = true;
    lightboxImage.removeAttribute("src");
    document.documentElement.style.overflow = previousHtmlOverflow;
    document.body.style.overflow = previousBodyOverflow;
    backgroundInertStates.forEach(([element, wasInert]) => { element.inert = wasInert; });
    window.scrollTo(0, pageScrollY);
    activeImage?.focus();
    activeImage = null;
  }

  projectImages.forEach((image) => {
    image.classList.add("lightbox-trigger");
    image.tabIndex = 0;
    image.setAttribute("role", "button");
    image.setAttribute("aria-label", `Vis billede i stor visning: ${image.alt}`);
    image.addEventListener("click", () => openLightbox(image));
    image.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openLightbox(image);
      }
    });
  });

  closeButton.addEventListener("click", closeLightbox);
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) closeLightbox();
  });
  lightbox.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeLightbox();
    } else if (event.key === "Tab") {
      // The close button is the only control inside the lightbox.
      event.preventDefault();
      closeButton.focus();
    }
  });
}
