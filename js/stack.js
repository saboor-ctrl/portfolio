/**
 * HealthLink: the animated tech stack.
 *
 * Draws four floating layers as SVG, with drops running down through them.
 * The motion itself lives in css/style.css. Hovering over (or tapping) a layer
 * lights it up and moves the others apart.
 */
(() => {
  const stack = document.getElementById("stack");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Top to bottom. Each layer has a label on its left and right side.
  const LAYERS = [
    { left: "React", right: "Next.js", top: "#cfe2ff", leftSide: "#8fb8ff", rightSide: "#a9c9ff", text: "#08195e" },
    {
      left: "TypeScript",
      right: "JavaScript",
      top: "#8db6ff",
      leftSide: "#4c86f7",
      rightSide: "#6a9dff",
      text: "#06124a",
    },
    { left: "Node.js", right: "Stack Auth", top: "#4f88ff", leftSide: "#1f55e6", rightSide: "#356cf5", text: "#fff" },
    { left: "MongoDB", right: "database", top: "#2f62ea", leftSide: "#0b2a9a", rightSide: "#1440c4", text: "#fff" },
  ];

  const CENTER = 200;
  const HALF_WIDTH = 172;
  const HALF_HEIGHT = 74;
  const THICKNESS = 36;
  const GAP = 134;
  const SLANT = HALF_HEIGHT / HALF_WIDTH;

  function reactLogo(y) {
    const orbits = [0, 60, 120].map((angle) => `<ellipse rx="92" ry="35" transform="rotate(${angle})"/>`).join("");
    return `
      <g transform="matrix(1 0 0 ${SLANT} ${CENTER} ${y})">
        <g class="orb" fill="none" stroke="#1746e0" stroke-width="7">
          ${orbits}<circle r="13" fill="#1746e0" stroke="none"/>
        </g>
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
          <text transform="matrix(1 ${SLANT} 0 1 ${CENTER - HALF_WIDTH / 2} ${labelY})" fill="${layer.text}">${layer.left}</text>
          <text transform="matrix(1 ${-SLANT} 0 1 ${CENTER + HALF_WIDTH / 2} ${labelY})" fill="${layer.text}">${layer.right}</text>
          ${index === 0 ? reactLogo(y) : waterDrop(y, index)}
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
