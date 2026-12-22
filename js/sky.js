// =============================================
//   THE SKY: everything here is drawn on <canvas>
//   Part 1: helpers
//   Part 2: the background (night sky or daytime)
//   Part 3: the eclipse opening
// =============================================

(() => {
  // ---------- SETTINGS (safe to change!) ----------
  const STARS = 170; // how many stars on a laptop screen
  const SHOOTING_STAR_EVERY = 11; // seconds
  const CLOUD_SPEED = 1; // 2 is twice as fast

  // When each part of the eclipse happens, in seconds
  const EXPAND = 0.95; // the ball of light bursts into a sun
  const MOON_START = 1.7; // the moon comes into view
  const TOTALITY = 4.2; // the moon lines up exactly with the sun
  const FADE_START = 5.8; // everything starts fading away
  const END = 6.6; // your name slides in

  // ---------- PART 1: HELPERS ----------
  const page = document.documentElement;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2; // a full circle

  const clamp = (x) => Math.min(1, Math.max(0, x));
  const mix = (a, b, amount) => a + (b - a) * amount;

  // Goes from 0 to 1 as x goes from "from" to "to", with a soft start and stop
  function smooth(from, to, x) {
    const t = clamp((x - from) / (to - from));
    return t * t * (3 - 2 * t);
  }

  // Random numbers that come out the same every time, so the sky never changes
  function makeRandom(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let n = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Cloudy, natural-looking randomness. Used for the sun, moon and corona.
  function makeNoise(seed) {
    const random = makeRandom(seed);
    const grid = Float32Array.from({ length: 65536 }, random);
    const at = (x, y) => grid[((y & 255) << 8) | (x & 255)];

    function single(x, y) {
      const col = Math.floor(x);
      const row = Math.floor(y);
      let fx = x - col;
      let fy = y - row;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      return mix(
        mix(at(col, row), at(col + 1, row), fx),
        mix(at(col, row + 1), at(col + 1, row + 1), fx),
        fy
      );
    }

    // Adds big, medium and small bumps together
    return (x, y, layers) => {
      let total = 0;
      let size = 0.5;
      for (let i = 0; i < layers; i++) {
        total += single(x, y) * size;
        x = x * 2 + 17.3;
        y = y * 2 + 9.1;
        size /= 2;
      }
      return total / (1 - size * 2);
    };
  }

  function makeCanvas(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    return canvas;
  }

  // Makes a picture one pixel at a time. "paint" gets a position from -1 to 1
  // and returns [red, green, blue, see-through amount].
  function paintPixels(size, paint) {
    const canvas = makeCanvas(size, size);
    const ctx = canvas.getContext("2d");
    const image = ctx.createImageData(canvas.width, canvas.width);
    let i = 0;
    for (let row = 0; row < canvas.width; row++) {
      for (let col = 0; col < canvas.width; col++) {
        const x = ((col + 0.5) / canvas.width) * 2 - 1;
        const y = ((row + 0.5) / canvas.width) * 2 - 1;
        const [r, g, b, a] = paint(x, y);
        image.data[i++] = r;
        image.data[i++] = g;
        image.data[i++] = b;
        image.data[i++] = a * 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  }

  // A soft round glow. "color" is like "255 200 120".
  function glow(ctx, x, y, radius, color, strength) {
    if (radius <= 0 || strength <= 0) return;
    const fill = ctx.createRadialGradient(x, y, 0, x, y, radius);
    fill.addColorStop(0, `rgb(${color} / ${strength})`);
    fill.addColorStop(0.3, `rgb(${color} / ${strength * 0.45})`);
    fill.addColorStop(0.6, `rgb(${color} / ${strength * 0.12})`);
    fill.addColorStop(1, `rgb(${color} / 0)`);
    ctx.fillStyle = fill;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function dot(ctx, x, y, radius) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
  }

  // Draws a picture with its middle at x, y
  function stamp(ctx, picture, x, y, width, height, turn = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.drawImage(picture, -width / 2, -height / 2, width, height);
    ctx.restore();
  }

  // Matches the canvas to the screen, and keeps it sharp without
  // giving slower computers too many pixels to draw.
  function fitCanvas(canvas, ctx, maxPixels) {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    const sharpness = Math.min(
      window.devicePixelRatio || 1,
      2,
      Math.sqrt(maxPixels / (width * height))
    );
    canvas.width = Math.round(width * sharpness);
    canvas.height = Math.round(height * sharpness);
    ctx.setTransform(sharpness, 0, 0, sharpness, 0, 0);
    return { width, height, sharpness };
  }

  // ---------- PART 2: THE BACKGROUND ----------
  const skyCanvas = document.querySelector("#sky");
  const sky = skyCanvas.getContext("2d");
  let screen = { width: 0, height: 0, sharpness: 1 };
  let stillStars = null; // stars that don't twinkle, drawn once and reused
  let brightStars = [];
  let galaxies = null;
  let clouds = null;

  const isDark = () => page.dataset.theme === "dark";

  // A spiral galaxy: thousands of tiny stars placed along curved arms
  function makeGalaxy(seed, arms, twist, coreColor, armColor) {
    const random = makeRandom(seed);
    const size = 560;
    const middle = size / 2;
    const canvas = makeCanvas(size, size);
    const ctx = canvas.getContext("2d");
    ctx.globalCompositeOperation = "lighter"; // overlapping light gets brighter
    glow(ctx, middle, middle, middle, armColor, 0.2);

    for (let i = 0; i < 6500; i++) {
      const far = Math.pow(random(), 0.75); // 0 is the middle, 1 is the edge
      const arm = Math.floor(random() * arms) * (TAU / arms);
      const spread = (random() + random() + random() - 1.5) * (0.75 - far * 0.3);
      const angle = arm + Math.log(far * 9 + 1) * twist + spread;
      const distance = far * middle * 0.94;
      const x = middle + Math.cos(angle) * distance;
      const y = middle + Math.sin(angle) * distance;
      const pink = random() < 0.05; // glowing gas where new stars are born
      const color = pink ? "255 130 170" : far < 0.25 ? coreColor : armColor;
      ctx.fillStyle = `rgb(${color} / ${(1 - far) * 0.5 + 0.08})`;
      dot(ctx, x, y, pink ? 1.7 : 0.5 + random() * 0.9);
    }
    glow(ctx, middle, middle, middle * 0.42, coreColor, 0.6);
    return canvas;
  }

  // A fluffy cloud: lots of soft puffs, wide at the bottom and round on top
  function makeCloud(seed) {
    const random = makeRandom(seed);
    const canvas = makeCanvas(520, 240);
    const ctx = canvas.getContext("2d");
    const puffs = [];
    for (let i = 0; i < 46; i++) {
      const along = random() * 2 - 1;
      const tall = 1 - along * along;
      puffs.push({
        x: 260 + along * 185,
        y: 172 - random() * tall * 92,
        size: 26 + tall * 34 * (0.5 + random() * 0.5),
      });
    }
    // The shaded underside first, then the bright tops
    for (const puff of puffs) glow(ctx, puff.x, puff.y + 12, puff.size * 1.25, "212 227 248", 0.6);
    for (const puff of puffs) glow(ctx, puff.x, puff.y - 4, puff.size, "255 255 255", 0.85);
    return canvas;
  }

  function buildNight() {
    const { width, height, sharpness } = screen;
    const random = makeRandom(7);
    const colors = ["255 255 255", "207 220 255", "255 236 207"];
    const amount = Math.round(STARS * clamp((width * height) / 1100000 + 0.25));

    stillStars = makeCanvas(width * sharpness, height * sharpness);
    const ctx = stillStars.getContext("2d");
    ctx.scale(sharpness, sharpness);

    // The Milky Way: a faint, dusty band across the sky. It's drawn small and
    // bright, then stretched and dimmed, which keeps it perfectly smooth.
    const long = Math.hypot(width, height);
    const band = makeCanvas(long / 8, height / 8);
    const dust = band.getContext("2d");
    dust.scale(1 / 8, 1 / 8);
    for (let i = 0; i < 34; i++) {
      const x = random() * long;
      const y = height * (0.5 + (random() + random() - 1) * 0.13);
      glow(dust, x, y, height * (0.1 + random() * 0.14), i % 3 ? "110 120 215" : "165 105 190", 0.35);
    }
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-0.55);
    ctx.globalAlpha = 0.22;
    ctx.drawImage(band, -long / 2, -height / 2, long, height);
    ctx.globalAlpha = 1;
    for (let i = 0; i < amount * 3; i++) {
      const x = (random() - 0.5) * long;
      const y = (random() + random() + random() - 1.5) * height * 0.22;
      ctx.fillStyle = `rgb(220 226 255 / ${0.1 + random() * 0.28})`;
      dot(ctx, x, y, 0.3 + random() * 0.4);
    }
    ctx.restore();

    for (let i = 0; i < amount; i++) {
      ctx.fillStyle = `rgb(${colors[i % 3]} / ${0.25 + random() * 0.45})`;
      dot(ctx, random() * width, random() * height, 0.4 + random() * 0.6);
    }

    brightStars = Array.from({ length: Math.round(amount / 4) }, (_, i) => ({
      x: random() * width,
      y: random() * height,
      size: 0.8 + random() * 0.8,
      color: colors[i % 3],
      speed: 0.6 + random() * 1.3,
      start: random() * TAU,
      sparkle: i % 5 === 0, // these ones get a little cross of light
    }));

    galaxies = galaxies || [
      { picture: makeGalaxy(21, 2, 2.3, "255 226 180", "150 170 255"), x: 0.85, y: 0.27, size: 0.46, flat: 0.5, tilt: -0.45, turn: 0.012, light: 0.85 },
      { picture: makeGalaxy(5, 3, 1.9, "255 214 214", "205 140 235"), x: 0.09, y: 0.74, size: 0.27, flat: 0.62, tilt: 0.6, turn: -0.016, light: 0.75 },
      { picture: makeGalaxy(88, 2, 2.8, "235 245 255", "120 205 225"), x: 0.24, y: 0.19, size: 0.13, flat: 0.28, tilt: 0.35, turn: 0.02, light: 0.8 },
    ];
  }

  function buildDay() {
    if (clouds) return;
    const pictures = [3, 14, 29].map(makeCloud);
    // "far" clouds are smaller and slower, so the sky looks deep
    clouds = [
      { picture: 0, x: 0.06, y: 0.2, size: 1, speed: 7 },
      { picture: 1, x: 0.44, y: 0.12, size: 0.55, speed: 3.5 },
      { picture: 2, x: 0.7, y: 0.42, size: 0.85, speed: 5.5 },
      { picture: 1, x: 0.24, y: 0.62, size: 0.95, speed: 6.5 },
      { picture: 0, x: 0.92, y: 0.78, size: 0.7, speed: 4.5 },
      { picture: 2, x: 0.55, y: 0.88, size: 0.5, speed: 3 },
    ].map((cloud) => ({ ...cloud, picture: pictures[cloud.picture] }));
  }

  function drawNight(time) {
    const { width, height } = screen;
    const small = width < 700;
    const big = Math.min(Math.max(width, height * 0.8), 1500);
    sky.drawImage(stillStars, 0, 0, width, height);

    sky.globalCompositeOperation = "lighter";
    for (const galaxy of galaxies) {
      const size = galaxy.size * big;
      sky.save();
      sky.globalAlpha = galaxy.light * (small ? 0.5 : 1); // dimmer behind phone text
      sky.translate(galaxy.x * width, galaxy.y * height);
      sky.rotate(galaxy.tilt);
      sky.scale(1, galaxy.flat); // squashed, so we see it from the side
      sky.rotate(time * galaxy.turn);
      sky.drawImage(galaxy.picture, -size / 2, -size / 2, size, size);
      sky.restore();
    }

    for (const star of brightStars) {
      const light = 0.55 + 0.45 * Math.sin(time * star.speed + star.start);
      sky.fillStyle = `rgb(${star.color} / ${0.25 + light * 0.7})`;
      dot(sky, star.x, star.y, star.size);
      if (star.sparkle) {
        const reach = star.size * (3 + light * 5);
        sky.fillStyle = `rgb(${star.color} / ${light * 0.35})`;
        sky.fillRect(star.x - reach, star.y - 0.35, reach * 2, 0.7);
        sky.fillRect(star.x - 0.35, star.y - reach, 0.7, reach * 2);
      }
    }
    if (!calm) drawShootingStar(time);
    sky.globalCompositeOperation = "source-over";
  }

  function drawShootingStar(time) {
    const { width, height } = screen;
    const number = Math.floor(time / SHOOTING_STAR_EVERY);
    const age = (time % SHOOTING_STAR_EVERY) - (SHOOTING_STAR_EVERY - 1.5);
    if (age < 0 || age > 1.1) return;
    const random = makeRandom(number + 400); // each one takes a different path
    const angle = 0.3 + random() * 0.35;
    const travel = 1 - Math.pow(1 - age / 1.1, 2);
    const x = width * (0.1 + random() * 0.55) + Math.cos(angle) * travel * 420;
    const y = height * (0.08 + random() * 0.3) + Math.sin(angle) * travel * 420;
    const tailX = x - Math.cos(angle) * 130;
    const tailY = y - Math.sin(angle) * 130;
    const light = Math.sin((age / 1.1) * Math.PI);
    const tail = sky.createLinearGradient(x, y, tailX, tailY);
    tail.addColorStop(0, `rgb(255 255 255 / ${light * 0.9})`);
    tail.addColorStop(1, "rgb(170 195 255 / 0)");
    sky.strokeStyle = tail;
    sky.lineWidth = 1.6;
    sky.beginPath();
    sky.moveTo(x, y);
    sky.lineTo(tailX, tailY);
    sky.stroke();
    glow(sky, x, y, 9, "220 232 255", light * 0.8);
  }

  function drawDay(time) {
    const { width, height } = screen;
    const sunX = width * 0.86;
    const sunY = Math.max(height * 0.24, 130);
    const sunSize = Math.min(width * 0.09, 58);
    const reach = Math.hypot(width, height) * 0.75;

    // Long rays that turn slowly. Each one also gets brighter and dimmer.
    glow(sky, sunX, sunY, reach * 0.8, "255 240 196", 0.95);
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * TAU + time * 0.012;
      const wide = 0.05 + 0.035 * Math.sin(i * 2.4);
      const light = 0.34 + 0.16 * Math.sin(time * 0.35 + i * 1.9);
      const ray = sky.createRadialGradient(sunX, sunY, sunSize, sunX, sunY, reach);
      ray.addColorStop(0, `rgb(255 247 214 / ${light})`);
      ray.addColorStop(1, "rgb(255 247 214 / 0)");
      sky.fillStyle = ray;
      sky.beginPath();
      sky.moveTo(sunX, sunY);
      sky.arc(sunX, sunY, reach, angle - wide, angle + wide);
      sky.fill();
    }

    // The sun, with a thin halo around it
    glow(sky, sunX, sunY, sunSize * 3.2, "255 214 120", 0.75);
    const face = sky.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunSize);
    face.addColorStop(0, "#fffef4");
    face.addColorStop(0.7, "#fff0b8");
    face.addColorStop(1, "#ffdf8c");
    sky.fillStyle = face;
    dot(sky, sunX, sunY, sunSize);
    sky.strokeStyle = "rgb(255 255 255 / 0.4)";
    sky.lineWidth = 2;
    sky.beginPath();
    sky.arc(sunX, sunY, sunSize * (2.5 + Math.sin(time * 0.4) * 0.06), 0, TAU);
    sky.stroke();

    const scale = Math.min(Math.max(width / 1100, 0.55), 1.3);
    for (const cloud of clouds) {
      const cloudWidth = 520 * cloud.size * scale;
      const cloudHeight = 240 * cloud.size * scale;
      // When a cloud leaves on the right, it comes back on the left
      const lane = width + cloudWidth;
      const x = ((cloud.x * lane + time * cloud.speed * CLOUD_SPEED) % lane) - cloudWidth / 2;
      const y = cloud.y * height + Math.sin(time * 0.15 + cloud.x * 9) * 4;
      stamp(sky, cloud.picture, x, y, cloudWidth, cloudHeight);
    }
    drawBirds(time);
  }

  // A small flock crossing the sky, gliding between flaps
  function drawBirds(time) {
    const { width, height } = screen;
    const lane = width + 300;
    const leadX = ((time * 22 + width * 0.24) % lane) - 100;
    const leadY = height * 0.27 + Math.sin(time * 0.3) * 14;
    sky.strokeStyle = "rgb(84 101 132 / 0.6)";
    sky.lineWidth = 1.5;
    sky.lineCap = "round";
    [[0, 0], [-26, 13], [-30, -15], [-54, 25], [-60, -28]].forEach(([dx, dy], i) => {
      const x = leadX + dx + Math.sin(time * 0.7 + i) * 3;
      const y = leadY + dy + Math.cos(time * 0.9 + i * 2) * 3;
      const flapping = 0.35 + 0.65 * smooth(-0.2, 0.4, Math.sin(time * 0.8 + i));
      const wing = Math.sin(time * 9 + i * 1.3) * 5 * flapping;
      const span = 8 - i * 0.6;
      sky.beginPath();
      sky.moveTo(x - span, y - wing);
      sky.quadraticCurveTo(x - span * 0.45, y - 3 - wing * 0.3, x, y);
      sky.quadraticCurveTo(x + span * 0.45, y - 3 - wing * 0.3, x + span, y - wing);
      sky.stroke();
    });
  }

  let skyTime = 20; // a little way in, so everything is already spread out

  function drawSky() {
    sky.clearRect(0, 0, screen.width, screen.height);
    if (isDark()) {
      if (!stillStars) buildNight();
      drawNight(skyTime);
    } else {
      buildDay();
      drawDay(skyTime);
    }
  }

  function resizeSky() {
    screen = fitCanvas(skyCanvas, sky, 2600000);
    stillStars = null; // make the stars again for the new size
    drawSky();
  }

  let lastSky = 0;
  function skyLoop(now) {
    requestAnimationFrame(skyLoop);
    // 30 pictures a second is plenty for slow movement, and saves battery
    if (now - lastSky < 31) return;
    const passed = Math.min((now - lastSky) / 1000, 0.1);
    lastSky = now;
    if (page.classList.contains("opening")) return; // hidden by the eclipse
    skyTime += passed;
    drawSky();
  }

  resizeSky();
  new ResizeObserver(() => {
    if (skyCanvas.clientWidth !== screen.width || skyCanvas.clientHeight !== screen.height) resizeSky();
  }).observe(skyCanvas);
  // Redraw straight away when the dark mode button is pressed
  new MutationObserver(drawSky).observe(page, { attributeFilter: ["data-theme"] });
  if (!calm) requestAnimationFrame(skyLoop);

  // ---------- PART 3: THE ECLIPSE ----------
  // The sun's surface: hot, bubbling patches that get redder near the edge
  function makeSun(size, seed) {
    const noise = makeNoise(seed);
    return paintPixels(size, (x, y) => {
      const far = Math.hypot(x, y);
      if (far > 1) return [0, 0, 0, 0];
      const front = Math.sqrt(1 - far * far); // 1 in the middle, 0 at the edge
      const u = x / (1 + front); // wraps the pattern around a ball
      const v = y / (1 + front);
      const bend = noise(u * 5 + 40, v * 5 + 40, 3) * 2.2;
      const patches = noise(u * 9 + bend + 60, v * 9 - bend + 60, 5);
      const veins = 1 - Math.abs(noise(u * 15 + 90, v * 15 + bend + 90, 4) * 2 - 1);
      const heat = clamp(0.3 + front * 0.5 + (patches - 0.5) * 1.1 + (veins - 0.75) * 0.5);
      return [
        255,
        mix(92, 244, Math.pow(heat, 0.85)),
        mix(18, 190, Math.pow(heat, 2.4)),
        clamp((1 - far) * size * 0.5),
      ];
    });
  }

  // The moon's surface: bumps and craters, lit from the left where the sun is
  function makeMoon(size) {
    const noise = makeNoise(12);
    const random = makeRandom(31);
    const craters = Array.from({ length: 46 }, () => {
      const angle = random() * TAU;
      const far = Math.sqrt(random()) * 0.94;
      return { x: Math.cos(angle) * far, y: Math.sin(angle) * far, r: 0.022 + Math.pow(random(), 3) * 0.15 };
    });

    function bumps(x, y) {
      let tall = noise(x * 7 + 50, y * 7 + 50, 5) * 0.05;
      for (const crater of craters) {
        const dx = x - crater.x;
        const dy = y - crater.y;
        const reach = crater.r * 1.5;
        if (dx > reach || dx < -reach || dy > reach || dy < -reach) continue;
        const d = Math.hypot(dx, dy) / crater.r;
        if (d < 1) tall += (d * d - 0.75) * crater.r * 0.42; // the bowl
        else if (d < 1.5) tall += (1.5 - d) * (1.5 - d) * crater.r * 0.42; // the rim
      }
      return tall;
    }

    return paintPixels(size, (x, y) => {
      const far = Math.hypot(x, y);
      if (far > 1) return [0, 0, 0, 0];
      const front = Math.sqrt(1 - far * far);
      const here = bumps(x, y);
      const slopeX = (bumps(x + 0.006, y) - here) / 0.006;
      const slopeY = (bumps(x, y + 0.006) - here) / 0.006;
      const light = clamp(0.24 - x * 0.4 - y * 0.15 + slopeX * 0.7 + slopeY * 0.28 + front * 0.42);
      const seas = smooth(0.42, 0.62, noise(x * 2.1 + 22, y * 2.1 + 31, 4)); // big dark patches
      const shade = light * mix(1, 0.6, seas) * 235;
      return [shade * 0.96 + 8, shade * 0.98 + 9, shade * 1.04 + 14, clamp((1 - far) * size * 0.5)];
    });
  }

  // The corona: thin streamers of light flowing away from the sun
  const CORONA_REACH = 3.6; // how far it goes, compared to the size of the sun
  function makeCorona(seed) {
    const noise = makeNoise(seed);
    return paintPixels(620, (x, y) => {
      const far = Math.hypot(x, y) * CORONA_REACH;
      if (far < 0.9 || far > CORONA_REACH) return [0, 0, 0, 0];
      const angle = Math.atan2(y, x);
      const curl = angle + (far - 1) * 0.07 * Math.sin(angle * 3 + seed); // streamers bend a little
      const cx = Math.cos(curl);
      const cy = Math.sin(curl);
      const petals = noise(cx * 2.4 + 30, cy * 2.4 + 30, 3); // a few big streamers
      const threads = noise(cx * 21 + 70, cy * 21 + 70, 3); // many thin ones
      const length = 0.16 + Math.pow(petals, 2.4) * 2.7;
      const out = Math.max(0, far - 1);
      const inner = Math.exp(-out * 10) * 0.75;
      const outer = Math.exp(-out / length) * (0.12 + Math.pow(threads, 2) * 1.5) * 0.62;
      const light = clamp((inner + outer) * (1 - smooth(CORONA_REACH * 0.55, CORONA_REACH, far)));
      const cool = smooth(0, 1.8, out); // warm near the sun, blue far away
      return [mix(255, 196, cool), mix(246, 214, cool), mix(228, 255, cool), light];
    });
  }

  // How much of the sun is covered, from 0 to 1. This is the exact area where
  // two circles overlap, so the sky gets dark at just the right moment.
  function coverage(distance, sunSize, moonSize) {
    if (distance >= sunSize + moonSize) return 0;
    if (distance <= Math.abs(moonSize - sunSize)) return 1;
    const s2 = sunSize * sunSize;
    const m2 = moonSize * moonSize;
    const a = Math.acos((distance * distance + s2 - m2) / (2 * distance * sunSize));
    const b = Math.acos((distance * distance + m2 - s2) / (2 * distance * moonSize));
    const overlap = s2 * (a - Math.sin(2 * a) / 2) + m2 * (b - Math.sin(2 * b) / 2);
    return overlap / (Math.PI * s2);
  }

  // Reads a color like #dbe9fb from style.css as [red, green, blue]
  function cssColor(name) {
    const hex = getComputedStyle(page).getPropertyValue(name).trim();
    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  }

  function makeEclipse(canvas) {
    const ctx = canvas.getContext("2d");
    let view;
    let R; // the size of the sun, from its middle to its edge
    function resize() {
      view = fitCanvas(canvas, ctx, 4000000);
      R = Math.min(Math.min(view.width, view.height) * 0.2, 165);
    }
    resize();

    const detail = Math.min(440, Math.round(R * 2 * view.sharpness));
    const suns = [makeSun(detail, 4), makeSun(detail, 9)];
    const moon = makeMoon(detail);
    const coronas = [makeCorona(3), makeCorona(8)];
    const top = cssColor("--sky-top");
    const bottom = cssColor("--sky-bottom");
    const random = makeRandom(99);

    // Every spark's path is planned before the animation starts
    const infall = Array.from({ length: 90 }, () => ({
      angle: random() * TAU, far: 0.8 + random() * 2.2, start: random() * 0.35, size: 0.8 + random() * 1.6,
    }));
    const burst = Array.from({ length: 150 }, () => ({
      angle: random() * TAU, far: 1.4 + Math.pow(random(), 2) * 4.5, life: 0.8 + random() * 0.9, size: 0.8 + random() * 2.4,
    }));
    const wind = Array.from({ length: 210 }, () => ({
      angle: random() * TAU, start: 1.5 + random() * 4.1, life: 0.9 + random() * 1.1,
      speed: 0.5 + random() * 1.1, bend: random() * 0.5 - 0.25, size: 0.5 + random() * 1.3,
    }));
    const flares = Array.from({ length: 9 }, (_, i) => ({
      angle: (i / 9) * TAU + random() * 0.5, wide: 0.07 + random() * 0.1,
      tall: 0.14 + random() * 0.24, lean: random() * 0.14 - 0.07, start: random() * TAU,
    }));
    const stars = Array.from({ length: 150 }, () => ({
      x: random(), y: random(), size: 0.4 + random() * 1.1, light: 0.3 + random() * 0.7, start: random() * TAU,
    }));

    // Plumes and loops of glowing gas that stand up from the edge of the sun.
    // They're orange in daylight and pink in the dark, like the real ones.
    function drawFlares(t, size, strength, dark) {
      const edge = `255 ${Math.round(mix(112, 84, dark))} ${Math.round(mix(24, 92, dark))}`;
      const hot = `255 ${Math.round(mix(186, 176, dark))} ${Math.round(mix(70, 168, dark))}`;
      ctx.save();
      ctx.lineCap = "round";
      for (const flare of flares) {
        const wave = 1 + 0.16 * Math.sin(t * 2.1 + flare.start);
        const tall = flare.tall * smooth(1.5, 2.4, t) * wave * size;
        const wide = flare.wide * size;
        const lean = flare.lean * size * (3 + wave);
        const foot = size * 0.97;
        ctx.save();
        ctx.rotate(flare.angle);

        // The plume: wide at the bottom, with a curling tip
        const paint = ctx.createLinearGradient(foot, 0, foot + tall * 1.2, 0);
        paint.addColorStop(0, `rgb(${hot} / ${strength})`);
        paint.addColorStop(0.45, `rgb(${edge} / ${strength * 0.6})`);
        paint.addColorStop(1, `rgb(${edge} / 0)`);
        ctx.fillStyle = paint;
        ctx.beginPath();
        ctx.moveTo(foot, -wide * 0.7);
        ctx.bezierCurveTo(foot + tall * 0.35, -wide * 0.5, foot + tall * 0.7, lean - wide * 0.3, foot + tall * 1.2, lean * 1.8);
        ctx.bezierCurveTo(foot + tall * 0.75, lean + wide * 0.45, foot + tall * 0.3, wide * 0.3, foot, wide * 0.7);
        ctx.fill();

        // One bright loop arching over next to it
        const arch = foot + tall * 0.95;
        ctx.beginPath();
        ctx.moveTo(foot, wide * 0.2);
        ctx.bezierCurveTo(arch, wide * 0.1, arch, wide * 2.3, foot, wide * 2.1);
        ctx.strokeStyle = `rgb(${edge} / ${strength * 0.3})`;
        ctx.lineWidth = size * 0.045;
        ctx.stroke();
        ctx.strokeStyle = `rgb(${hot} / ${strength * 0.85})`;
        ctx.lineWidth = size * 0.014;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // Draws the eclipse exactly as it looks at "t" seconds
    function draw(t) {
      const { width, height } = view;
      const fade = smooth(FADE_START, END, t);
      const stay = 1 - fade;

      // How big is the sun right now?
      const spark = smooth(0, 0.55, t) * (0.09 + 0.012 * Math.sin(t * 24)) * (1 - 0.45 * smooth(0.65, EXPAND, t));
      const open = clamp((t - EXPAND) / 0.85);
      const spring = 1 + 2.4 * Math.pow(open - 1, 3) + 1.4 * Math.pow(open - 1, 2); // grows a bit too far, then settles
      const sunSize = R * (t < EXPAND ? spark : mix(0.05, 1, spring));

      // Where is the moon? It follows a gentle curve and slows into place.
      const trip = clamp((t - MOON_START) / (TOTALITY - MOON_START));
      const left = Math.pow(1 - trip, 1.6);
      const moonSize = R * 1.025;
      const moonX = left * R * 3.1;
      const moonY = -Math.sin(left * 1.5) * R * 0.75;
      const covered = t < MOON_START ? 0 : coverage(Math.hypot(moonX, moonY), sunSize, moonSize);
      const dark = smooth(0.3, 1, covered) * stay;
      const total = smooth(0.965, 1, covered); // the corona only shows at the very end

      // The sky starts and ends as the same color as the page behind it
      const paint = ctx.createLinearGradient(0, 0, 0, height);
      const blend = (color, night) => `rgb(${color.map((c, i) => Math.round(mix(c, night[i], dark))).join(" ")})`;
      paint.addColorStop(0, blend(top, [3, 4, 10]));
      paint.addColorStop(1, blend(bottom, [11, 11, 26]));
      ctx.fillStyle = paint;
      ctx.fillRect(0, 0, width, height);

      for (const star of stars) {
        const light = dark * star.light * (0.75 + 0.25 * Math.sin(t * 3 + star.start));
        if (light < 0.02) continue;
        ctx.fillStyle = `rgb(235 240 255 / ${light})`;
        dot(ctx, star.x * width, star.y * height, star.size);
      }

      ctx.save();
      ctx.translate(width / 2, height / 2);

      // Sparks spiral in to form the ball of light
      if (t < EXPAND) {
        for (const s of infall) {
          const age = clamp((t - s.start) / (EXPAND - 0.1 - s.start));
          if (age <= 0 || age >= 1) continue;
          const far = R * s.far * Math.pow(1 - age, 1.5);
          const angle = s.angle + age * age * 2.6;
          ctx.fillStyle = `rgb(255 172 58 / ${Math.sin(age * Math.PI)})`;
          dot(ctx, Math.cos(angle) * far, Math.sin(angle) * far, s.size);
        }
      }

      // The solar expansion: shock rings and sparks rushing outward
      const boom = t - EXPAND;
      if (boom > 0 && boom < 1.8) {
        for (let ring = 0; ring < 3; ring++) {
          const age = clamp((boom - ring * 0.12) / 1.2);
          if (age <= 0 || age >= 1) continue;
          const out = 1 - Math.pow(1 - age, 3);
          ctx.strokeStyle = `rgb(255 ${186 - ring * 26} 84 / ${(1 - age) * (0.75 - ring * 0.2)})`;
          ctx.lineWidth = (1 - age) * R * 0.09 + 0.6;
          ctx.beginPath();
          ctx.arc(0, 0, R * out * (4.6 - ring * 0.9), 0, TAU);
          ctx.stroke();
        }
        ctx.lineCap = "round";
        for (const s of burst) {
          const age = boom / s.life;
          if (age >= 1) continue;
          const far = R * s.far * (1 - Math.pow(1 - age, 3));
          const tail = R * 0.24 * (1 - age);
          const cos = Math.cos(s.angle);
          const sin = Math.sin(s.angle);
          ctx.strokeStyle = `rgb(255 ${Math.round(mix(196, 110, age))} 62 / ${1 - age})`;
          ctx.lineWidth = s.size * (1 - age * 0.6);
          ctx.beginPath();
          ctx.moveTo(cos * Math.max(0, far - tail), sin * Math.max(0, far - tail));
          ctx.lineTo(cos * far, sin * far);
          ctx.stroke();
        }
        glow(ctx, 0, 0, R * 4 * smooth(0, 0.3, boom), "255 236 180", 0.9 * (1 - smooth(0.1, 1, boom)));
      }

      // Sunlight in the air, which gets weaker as the moon covers the sun
      const shine = (1 - covered * 0.9) * stay;
      glow(ctx, 0, 0, sunSize * 3.6, "255 178 70", 0.7 * shine);
      glow(ctx, 0, 0, sunSize * 1.7, "255 214 120", 0.95 * shine);

      // The corona: two layers drift in opposite directions, so it shimmers
      if (total > 0) {
        const wide = R * CORONA_REACH * 2 * (0.9 + 0.1 * smooth(TOTALITY - 0.4, TOTALITY + 0.9, t) + fade * 0.3);
        const beat = 0.06 * Math.sin(t * 2.6);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = total * stay * (0.85 + beat);
        stamp(ctx, coronas[0], 0, 0, wide, wide, (t - TOTALITY) * 0.035);
        ctx.globalAlpha = total * stay * (0.6 - beat);
        stamp(ctx, coronas[1], 0, 0, wide * 1.06, wide * 1.06, (TOTALITY - t) * 0.045);
        ctx.restore();
      }

      if (t > 1.5) drawFlares(t, sunSize, (0.8 - dark * 0.25) * stay, dark);

      // Solar wind: tiny embers that keep streaming off the sun
      for (const s of wind) {
        const age = (t - s.start) / s.life;
        if (age <= 0 || age >= 1) continue;
        const far = R * (1.02 + s.speed * age * (1.5 - age * 0.5));
        const angle = s.angle + s.bend * age;
        const light = Math.sin(age * Math.PI) * stay;
        ctx.fillStyle = `rgb(255 ${Math.round(mix(130, 206, dark))} ${Math.round(mix(40, 150, dark))} / ${light})`;
        dot(ctx, Math.cos(angle) * far, Math.sin(angle) * far, s.size);
      }

      // The sun. Two surfaces blend back and forth, so it looks like it's boiling.
      if (covered < 1 && sunSize > 0) {
        if (t < EXPAND) {
          glow(ctx, 0, 0, sunSize * 2.2, "255 226 140", 1);
          ctx.fillStyle = "#fff8dc";
          dot(ctx, 0, 0, sunSize * 0.75);
        } else {
          stamp(ctx, suns[0], 0, 0, sunSize * 2, sunSize * 2, t * 0.05);
          ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 1.7);
          stamp(ctx, suns[1], 0, 0, sunSize * 2, sunSize * 2, t * -0.04);
          ctx.globalAlpha = 1;
          glow(ctx, 0, 0, sunSize, "255 252 226", 0.9 * (1 - smooth(0.2, 1, open)));
        }
      }

      // The moon, which falls into shadow as it covers the sun
      if (t > MOON_START) {
        ctx.globalAlpha = smooth(MOON_START, MOON_START + 0.5, t) * stay;
        stamp(ctx, moon, moonX, moonY, moonSize * 2, moonSize * 2);
        ctx.fillStyle = `rgb(4 5 10 / ${smooth(0.1, 1, covered) * 0.93})`;
        dot(ctx, moonX, moonY, moonSize);
        ctx.globalAlpha = 1;
      }

      // Baily's beads: the last sunlight shining through valleys on the moon
      const angle = Math.atan2(-moonY, -moonX) || Math.PI; // the side the moon reaches last
      const lastLight = t > MOON_START ? smooth(0.93, 0.99, covered) * (1 - smooth(TOTALITY - 0.2, TOTALITY + 0.15, t)) : 0;
      if (lastLight > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let i = -6; i <= 6; i++) {
          const a = angle + i * 0.085 + Math.sin(i * 7) * 0.02;
          const light = lastLight * (1 - Math.abs(i) / 7.5) * (0.6 + 0.4 * Math.sin(i * 5 + t * 9));
          glow(ctx, Math.cos(a) * R, Math.sin(a) * R, R * 0.11, "255 244 214", light);
        }
        ctx.restore();
      }

      // The diamond ring: one last flash
      const flash = Math.exp(-Math.pow((t - (TOTALITY - 0.12)) / 0.2, 2));
      if (flash > 0.01) {
        const x = Math.cos(angle) * R;
        const y = Math.sin(angle) * R;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        glow(ctx, x, y, R * 1.5 * (0.6 + flash * 0.4), "255 240 212", flash);
        ctx.translate(x, y);
        for (let i = 0; i < 6; i++) {
          ctx.save();
          ctx.rotate((i / 6) * TAU + 0.26);
          ctx.scale(1, 0.018);
          glow(ctx, 0, 0, R * (i % 3 ? 1.3 : 2.3) * flash, "255 255 255", flash * 0.9);
          ctx.restore();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    return { draw, resize };
  }

  // main.js calls this. "whenDone" runs when the sun and moon have faded away.
  window.playEclipse = (whenDone) => {
    const canvas = document.querySelector("#eclipse");
    const eclipse = makeEclipse(canvas);
    let time = 0;
    let last = null;
    let closing = 0; // seconds since the eclipse ended or was skipped

    window.addEventListener("resize", eclipse.resize);
    function frame(now) {
      const passed = last === null ? 0 : Math.min((now - last) / 1000, 0.1);
      last = now;
      time += passed;
      eclipse.draw(Math.min(time, END));
      if (time >= END) whenDone();

      // Keep drawing while it fades out, then clean up
      if (!page.classList.contains("opening")) closing += passed;
      if (closing < 0.8) {
        requestAnimationFrame(frame);
      } else {
        window.removeEventListener("resize", eclipse.resize);
        canvas.remove();
      }
    }
    requestAnimationFrame(frame);
    return eclipse;
  };
})();
