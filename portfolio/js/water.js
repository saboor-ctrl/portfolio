/**
 * Landing page: the name "Saboor Fatima" seen through a sheet of water.
 *
 * 1. The name is drawn once onto a hidden 2D canvas and used as a WebGL texture.
 * 2. A small grid of water heights is simulated on the CPU (a classic ripple effect).
 * 3. The slope of the water at each point is sent to a shader, which bends the
 *    name and adds light, so moving the pointer looks like touching water.
 *
 * If WebGL is missing, or the visitor prefers reduced motion, the plain HTML
 * heading underneath is shown instead.
 */
(() => {
  const hero = document.getElementById("top");
  const canvas = document.getElementById("water");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion) return;

  const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
  if (!gl) return;

  const FONT = 'Jost, Futura, "Century Gothic", sans-serif';
  const DAMPING = 0.977; // how quickly ripples fade
  const STEP_MS = 16.6; // simulate at 60 steps a second on any screen
  const IDLE_DROP_MS = 2600; // a small drop falls this often on its own

  /* ---------- Shaders ---------- */

  const vertexSource = `
    attribute vec2 position;
    varying vec2 uv;
    void main() {
      uv = vec2(position.x, -position.y) * 0.5 + 0.5;
      gl_Position = vec4(position, 0.0, 1.0);
    }`;

  const fragmentSource = `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D nameTexture;
    uniform sampler2D waveTexture;
    uniform float time;
    uniform float aspect;
    uniform float strength;

    // Slow, drifting bands of light
    float flow(vec2 p) {
      float value = 0.0;
      for (int i = 0; i < 3; i++) {
        p += vec2(sin(p.y * 1.7 + time * 0.21), cos(p.x * 1.5 - time * 0.17));
        value += sin(p.x * 1.3 + p.y);
      }
      return value / 3.0;
    }

    void main() {
      vec2 slope = (texture2D(waveTexture, uv).xy - 0.5) * 2.0;
      vec2 drift = vec2(sin(uv.y * 9.0 + time * 0.7), cos(uv.x * 8.0 + time * 0.6)) * 0.0022;
      vec2 bent = uv + drift - slope * vec2(0.075 / aspect, 0.075) * strength;

      vec3 deep = vec3(0.031, 0.098, 0.369);
      vec3 blue = vec3(0.090, 0.275, 0.878);
      vec3 sky = vec3(0.42, 0.66, 1.0);

      // Water, fading to the page colour at the top and bottom
      float light = flow(vec2(bent.x * aspect, bent.y) * 2.1);
      float middle = smoothstep(0.0, 0.42, uv.y) * smoothstep(1.0, 0.62, uv.y);
      vec3 color = mix(deep, mix(blue * 0.72, blue, light * 0.5 + 0.5), middle);
      color += sky * pow(max(0.0, 1.0 - abs(light) * 3.2), 3.0) * 0.16 * middle;

      // The name: shadow, blue edge, then the letters
      float letters = texture2D(nameTexture, bent).r;
      float edge = texture2D(nameTexture, bent - slope * 0.012 - vec2(0.0016, 0.0)).r;
      float shadow = texture2D(nameTexture, bent - vec2(0.006 / aspect, 0.012)).r;
      color = mix(color, deep, shadow * 0.32 * (1.0 - letters));
      color = mix(color, sky, edge * 0.85);
      color = mix(color, vec3(0.95, 0.975, 1.0) - (0.5 - light * 0.5) * vec3(0.20, 0.12, 0.0), letters);

      // Highlight on the side of each ripple that faces the light
      float shine = max(0.0, dot(slope, normalize(vec2(-0.6, -0.8))));
      color += vec3(0.75, 0.88, 1.0) * pow(shine, 1.6) * 0.75;

      gl_FragColor = vec4(color, 1.0);
    }`;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  // One triangle large enough to cover the whole canvas
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  function createTexture(unit) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  const uniform = (name) => gl.getUniformLocation(program, name);
  createTexture(0);
  createTexture(1);
  gl.uniform1i(uniform("nameTexture"), 0);
  gl.uniform1i(uniform("waveTexture"), 1);
  const timeUniform = uniform("time");
  const aspectUniform = uniform("aspect");
  const strengthUniform = uniform("strength");

  /* ---------- Setup, repeated when the window changes width ---------- */

  let columns = 0;
  let rows = 0;
  let heights; // water heights now
  let previous; // water heights one step ago
  let pixels; // slopes, packed as colours for the shader

  function drawName(width, height, scale) {
    const sheet = document.createElement("canvas");
    sheet.width = canvas.width;
    sheet.height = canvas.height;
    const ctx = sheet.getContext("2d");
    ctx.scale(scale, scale);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#fff";

    const portrait = width < height;
    const margin = width * 0.05;
    ctx.font = `600 100px ${FONT}`;
    const widthAt100 = ctx.measureText("Saboor").width;
    const size = Math.min(((width * (portrait ? 0.88 : 0.62)) / widthAt100) * 100, height * 0.44);
    const baseline = height * (portrait ? 0.36 : 0.41);

    ctx.font = `600 ${size}px ${FONT}`;
    ctx.fillText("Saboor", margin - size * 0.03, baseline);
    ctx.textAlign = "right";
    ctx.fillText("Fatima", width - margin, baseline + size * (portrait ? 0.98 : 0.92));
    return sheet;
  }

  function setup() {
    const width = hero.clientWidth;
    const height = hero.clientHeight;
    const scale = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = width * scale;
    canvas.height = height * scale;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(aspectUniform, width / height);
    gl.uniform1f(strengthUniform, width > height ? 0.95 : 0.42);

    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawName(width, height, scale));

    columns = width > height ? 260 : 130;
    rows = Math.max(40, Math.round((columns * height) / width));
    heights = new Float32Array(columns * rows);
    previous = new Float32Array(columns * rows);
    pixels = new Uint8Array(columns * rows * 4).fill(128);
  }

  /* ---------- Water simulation ---------- */

  /** Push the water down around a point. x and y run from 0 to 1. */
  function drop(x, y, radius, force) {
    const centerX = x * columns;
    const centerY = y * rows;
    const top = Math.max(1, Math.floor(centerY - radius));
    const bottom = Math.min(rows - 1, centerY + radius + 1);
    const left = Math.max(1, Math.floor(centerX - radius));
    const right = Math.min(columns - 1, centerX + radius + 1);

    for (let row = top; row < bottom; row++) {
      for (let column = left; column < right; column++) {
        const distance = Math.hypot(column - centerX, row - centerY) / radius;
        if (distance < 1) heights[row * columns + column] -= force * (1 - distance * distance);
      }
    }
  }

  /** Each point moves toward the average of its neighbours, losing a little energy. */
  function step() {
    for (let row = 1; row < rows - 1; row++) {
      for (let column = 1; column < columns - 1; column++) {
        const i = row * columns + column;
        const neighbours = heights[i - 1] + heights[i + 1] + heights[i - columns] + heights[i + columns];
        previous[i] = (neighbours * 0.5 - previous[i]) * DAMPING;
      }
    }
    [heights, previous] = [previous, heights];
  }

  const toByte = (value) => Math.max(0, Math.min(255, 128 + value * 150));

  function packSlopes() {
    for (let row = 1; row < rows - 1; row++) {
      for (let column = 1; column < columns - 1; column++) {
        const i = row * columns + column;
        pixels[i * 4] = toByte(heights[i + 1] - heights[i - 1]);
        pixels[i * 4 + 1] = toByte(heights[i + columns] - heights[i - columns]);
      }
    }
  }

  /* ---------- Animation loop, paused while the header is off screen ---------- */

  let visible = true;
  let request = 0;
  let nextDrop = 0;
  let simulatedUntil = 0;

  function frame(now) {
    request = 0;
    if (!visible) return;

    if (now > nextDrop) {
      nextDrop = now + IDLE_DROP_MS;
      drop(0.1 + Math.random() * 0.8, 0.15 + Math.random() * 0.7, 8, 0.35);
    }

    if (now - simulatedUntil > 200) simulatedUntil = now - 16;
    while (simulatedUntil < now) {
      step();
      simulatedUntil += STEP_MS;
    }

    packSlopes();
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, columns, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.uniform1f(timeUniform, now / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    play();
  }

  function play() {
    if (!request && visible) request = requestAnimationFrame(frame);
  }

  /* ---------- Pointer ---------- */

  let lastPoint = null;

  function pointFrom(event) {
    const box = canvas.getBoundingClientRect();
    return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
  }

  hero.addEventListener("pointermove", (event) => {
    const [x, y] = pointFrom(event);
    if (lastPoint) {
      // Fill in the gap between two events so fast movement leaves a smooth trail
      const [fromX, fromY] = lastPoint;
      const count = Math.min(12, 1 + Math.floor(Math.hypot(x - fromX, y - fromY) * 40));
      for (let i = 1; i <= count; i++) {
        drop(fromX + ((x - fromX) * i) / count, fromY + ((y - fromY) * i) / count, 7, 0.075);
      }
    }
    lastPoint = [x, y];
  });

  hero.addEventListener("pointerdown", (event) => {
    lastPoint = pointFrom(event);
    drop(...lastPoint, 11, 0.8);
  });

  hero.addEventListener("pointerleave", () => {
    lastPoint = null;
  });

  /* ---------- Start ---------- */

  canvas.addEventListener("webglcontextlost", () => {
    visible = false;
    hero.classList.remove("wet");
    canvas.style.display = "none";
  });

  let lastWidth = 0;
  new ResizeObserver(() => {
    if (hero.clientWidth === lastWidth) return;
    lastWidth = hero.clientWidth;
    setup();
    play();
  }).observe(hero);

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    play();
  }).observe(hero);

  // Redraw the name once its font has loaded
  document.fonts
    ?.load("600 40px Jost", "SaborFtim")
    .then(() => {
      setup();
      play();
    })
    .catch(() => {});

  hero.classList.add("wet"); // hides the plain heading
})();
