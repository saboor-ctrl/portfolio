/**
 * Applies To Me: the animated tech stack.
 *
 * Draws three floating layers as SVG, with drops running down through them. On
 * the top layer, a webpage is scanned and each requirement gets marked.
 * The motion itself lives in css/style.css. Hovering over (or tapping) a layer
 * lights it up and moves the others apart.
 */
(() => {
  const stack = document.getElementById("stack");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Top to bottom. The first is the webpage; the others have a label on each side.
  const LAYERS = [
    { top: "#cfe2ff", leftSide: "#8fb8ff", rightSide: "#a9c9ff", text: "#08195e" },
    {
      left: "JavaScript",
      right: "HTML + CSS",
      top: "#8db6ff",
      leftSide: "#4c86f7",
      rightSide: "#6a9dff",
      text: "#06124a",
    },
    {
      left: "Chrome APIs",
      right: "Manifest V3",
      top: "#4f88ff",
      leftSide: "#1f55e6",
      rightSide: "#356cf5",
      text: "#fff",
    },
  ];

  const CENTER = 200;
  const HALF_WIDTH = 172;
  const HALF_HEIGHT = 74;
  const THICKNESS = 36;
  const GAP = 134;
  const SLANT = HALF_HEIGHT / HALF_WIDTH;

  // A webpage lying flat on the top layer. Each row is a requirement that gets
  // checked against the profile: a tick if it applies, a dash if it doesn't.
  function scannedPage(y) {
    const rows = [
      { width: 44, applies: true },
      { width: 34, applies: true },
      { width: 48, applies: false },
      { width: 38, applies: true },
    ];
    const marks = rows
      .map(({ width, applies }, row) => {
        const rowY = 20 + row * 20;
        const delay = `style="animation-delay:${row * 0.55}s"`;
        const icon = applies ? "M76 0l4 4 7-8" : "M77 0h9";
        return `
          <g transform="translate(0 ${rowY})" stroke-linecap="round" stroke-linejoin="round" fill="none">
            <path d="M15 0h${width}" stroke="#8fb0ee" stroke-width="7"/>
            <g class="mark" ${delay}>
              <path d="M15 0h${width}" stroke="${applies ? "#1746e0" : "#b9cff8"}" stroke-width="7"/>
              <circle cx="81" r="9" fill="${applies ? "#1746e0" : "#8fb0ee"}"/>
              <path d="${icon}" stroke="#fff" stroke-width="3"/>
            </g>
          </g>`;
      })
      .join("");
    const x = HALF_WIDTH / 100;
    const z = HALF_HEIGHT / 100;
    return `
      <g transform="matrix(${x} ${z} ${-x} ${z} ${CENTER} ${y - HALF_HEIGHT})">
        <rect x="5" y="5" width="90" height="90" rx="6" fill="#f2f6ff"/>
        ${marks}
        <rect class="scan" x="5" y="9" width="90" height="5" fill="#7fabff"/>
      </g>`;
  }

  function waterDrop(y, index) {
    const landing = y + HALF_HEIGHT * 0.58;
    const delay = `style="animation-delay:${index * 0.8}s"`;
    return `
      <ellipse class="ring" cx="${CENTER}" cy="${landing}" rx="46" ry="${46 * SLANT}"
        fill="none" stroke="#fff" stroke-width="2.5" ${delay}/>
      <path class="drip" d="M${CENTER} ${landing - 17}q7 9 7 13a7 7 0 0 1-14 0q0-4 7-13z" fill="#fff" ${delay}/>`;
  }

  function labels(layer, y) {
    return `
      <text transform="matrix(1 ${SLANT} 0 1 ${CENTER - HALF_WIDTH / 2} ${y})" fill="${layer.text}">${layer.left}</text>
      <text transform="matrix(1 ${-SLANT} 0 1 ${CENTER + HALF_WIDTH / 2} ${y})" fill="${layer.text}">${layer.right}</text>`;
  }

  function drawLayer(layer, index) {
    const y = 84 + index * GAP;
    const left = CENTER - HALF_WIDTH;
    const right = CENTER + HALF_WIDTH;
    const front = y + HALF_HEIGHT;
    const labelY = y + HALF_HEIGHT / 2 + THICKNESS / 2 + 6;
    const landDelay = (LAYERS.length - 1 - index) * 0.16;

    return `
      <g class="lay" data-index="${index}" style="animation-delay:${landDelay}s">
        <g style="animation-delay:${-index * 1.1}s">
          <path d="M${left} ${y}L${CENTER} ${front}v${THICKNESS}L${left} ${y + THICKNESS}z" fill="${layer.leftSide}"/>
          <path d="M${right} ${y}L${CENTER} ${front}v${THICKNESS}L${right} ${y + THICKNESS}z" fill="${layer.rightSide}"/>
          <path d="M${CENTER} ${y - HALF_HEIGHT}L${right} ${y}L${CENTER} ${front}L${left} ${y}z" fill="${layer.top}"/>
          ${layer.left ? labels(layer, labelY) : ""}
          ${index === 0 ? scannedPage(y) : waterDrop(y, index)}
        </g>
      </g>`;
  }

  // Draw from the bottom up, so upper layers cover lower ones
  stack.innerHTML = LAYERS.map(drawLayer).reverse().join("");
  const layers = [...stack.children];

  function highlight(active) {
    layers.forEach((layer) => {
      const index = Number(layer.dataset.index);
      const still = active === null || index === active;
      layer.classList.toggle("on", index === active);
      layer.style.transform = still ? "" : `translateY(${index < active ? -16 : 16}px)`;
    });
  }

  layers.forEach((layer) => {
    const show = () => highlight(Number(layer.dataset.index));
    layer.addEventListener("pointerenter", show);
    layer.addEventListener("click", show);
  });
  stack.addEventListener("pointerleave", () => highlight(null));

  // Drop the layers into place the first time they scroll into view
  if (!reducedMotion) {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        stack.classList.add("build");
        observer.disconnect();
      },
      { threshold: 0.25 },
    );
    observer.observe(stack);
  }
})();
