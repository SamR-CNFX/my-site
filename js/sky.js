// =============================================
//   THE SKY: everything here is drawn on <canvas>
//   Part 1: helpers
//   Part 2: the 3D models (sun, moon and galaxies)
//   Part 3: the background (night sky or daytime)
//   Part 4: the eclipse opening
// =============================================

(() => {
  // ---------- SETTINGS (safe to change!) ----------
  const STARS = 170; // how many stars on a laptop screen
  const SHOOTING_STAR_EVERY = 11; // seconds
  const CLOUD_SPEED = 1; // 2 is twice as fast
  const LIGHT_SPEED = 1; // how far stars stretch when you scroll. 0 turns it off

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
  const distance = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);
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

  // Cloudy, natural-looking randomness. Used for the galaxies and corona.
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

  // The same idea in 3D. Used on balls, so the pattern has no seams.
  function makeNoise3D(seed) {
    const random = makeRandom(seed);
    const grid = Float32Array.from({ length: 65536 }, random);
    const at = (x, y, z) => grid[(x + y * 157 + z * 24593) & 65535];

    function single(x, y, z) {
      const a = Math.floor(x);
      const b = Math.floor(y);
      const c = Math.floor(z);
      let fx = x - a;
      let fy = y - b;
      let fz = z - c;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      fz = fz * fz * (3 - 2 * fz);
      const front = mix(mix(at(a, b, c), at(a + 1, b, c), fx), mix(at(a, b + 1, c), at(a + 1, b + 1, c), fx), fy);
      const back = mix(mix(at(a, b, c + 1), at(a + 1, b, c + 1), fx), mix(at(a, b + 1, c + 1), at(a + 1, b + 1, c + 1), fx), fy);
      return mix(front, back, fz);
    }

    return (x, y, z, layers) => {
      let total = 0;
      let size = 0.5;
      for (let i = 0; i < layers; i++) {
        total += single(x, y, z) * size;
        x = x * 2 + 17.3;
        y = y * 2 + 9.1;
        z = z * 2 + 5.7;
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

  // ---------- PART 2: THE 3D MODELS ----------

  // THE SUN is a real ball. First we make a flat map of its whole surface, like
  // a map of the Earth. Then makeSun wraps that map around a ball and turns it.
  const MAP_WIDTH = 1024;
  const MAP_HEIGHT = 512;
  let sunMap = null;

  function makeSunMap() {
    const noise = makeNoise3D(4);
    const random = makeRandom(52);
    const map = new Uint8Array(MAP_WIDTH * MAP_HEIGHT);

    // Sunspots come in small groups, in two bands above and below the middle
    const spots = [];
    for (let group = 0; group < 7; group++) {
      const lon = (group / 7) * TAU + random() * 0.5;
      const lat = (group % 2 ? 1 : -1) * (0.18 + random() * 0.3);
      for (let i = 0; i < 4; i++) {
        const a = lon + (random() - 0.5) * 0.26;
        const b = lat + (random() - 0.5) * 0.1;
        spots.push({
          x: Math.cos(b) * Math.sin(a), y: Math.sin(b), z: Math.cos(b) * Math.cos(a),
          r: i ? 0.012 + random() * 0.022 : 0.04 + random() * 0.025,
        });
      }
    }

    let i = 0;
    for (let row = 0; row < MAP_HEIGHT; row++) {
      const lat = ((row + 0.5) / MAP_HEIGHT - 0.5) * Math.PI;
      for (let col = 0; col < MAP_WIDTH; col++) {
        const lon = (col / MAP_WIDTH) * TAU;
        const x = Math.cos(lat) * Math.sin(lon);
        const y = Math.sin(lat);
        const z = Math.cos(lat) * Math.cos(lon);
        const bend = noise(x * 3 + 20, y * 3 + 20, z * 3 + 20, 1) * 2;
        const grains = noise(x * 13 + bend + 40, y * 13 - bend + 40, z * 13 + 40, 3); // bubbling gas
        const veins = 1 - Math.abs(noise(x * 8 + 60, y * 8 + bend + 60, z * 8 + 60, 2) * 2 - 1);
        let heat = 0.5 + (grains - 0.5) * 1.15 + (veins - 0.75) * 0.6;
        for (const spot of spots) {
          if (Math.abs(y - spot.y) > spot.r * 2) continue; // nowhere near this one
          const far = distance(x - spot.x, y - spot.y, z - spot.z) / spot.r;
          if (far < 2) heat -= 0.5 * (1 - smooth(0.4, 1.2, far)) - 0.07 * smooth(2, 1.2, far);
        }
        map[i++] = clamp(heat) * 255;
      }
    }
    return map;
  }

  // Returns a sun with a paint(time) function, which draws it turned a bit more.
  // "cool" and "hot" are the colors of the dimmest and brightest gas.
  function makeSun(size, cool, hot) {
    sunMap = sunMap || makeSunMap();
    const picture = makeCanvas(size, size);
    const ctx = picture.getContext("2d");
    const image = ctx.createImageData(picture.width, picture.width);
    const pixels = new Uint32Array(image.data.buffer);
    const lean = 0.22; // the sun's axis is tipped over a little

    // For each dot of the picture, work out once which part of the ball it shows
    const total = picture.width * picture.width;
    const rows = new Int32Array(total);
    const cols = new Float32Array(total);
    const edge = new Uint8Array(total); // smooths the outline
    const front = new Float32Array(total); // the edge of the sun looks dimmer than the middle
    for (let i = 0; i < total; i++) {
      const x = (((i % picture.width) + 0.5) / picture.width) * 2 - 1;
      const y = ((Math.floor(i / picture.width) + 0.5) / picture.width) * 2 - 1;
      const far = distance(x, y);
      if (far >= 1) continue;
      const z = Math.sqrt(1 - far * far);
      const sideways = x * Math.cos(lean) + y * Math.sin(lean);
      const up = y * Math.cos(lean) - x * Math.sin(lean);
      rows[i] = Math.min(MAP_HEIGHT - 1, Math.floor((Math.asin(up) / Math.PI + 0.5) * MAP_HEIGHT)) * MAP_WIDTH;
      cols[i] = (Math.atan2(sideways, z) / TAU + 1) * MAP_WIDTH;
      front[i] = z * 128 - 51;
      edge[i] = clamp((1 - far) * picture.width * 0.5) * 255;
    }

    // Every heat from 0 to 255 gets a color
    const colors = Uint32Array.from({ length: 256 }, (_, i) => {
      const heat = i / 255;
      const red = Math.round(mix(cool[0], hot[0], Math.pow(heat, 0.6)));
      const green = Math.round(mix(cool[1], hot[1], Math.pow(heat, 0.85)));
      const blue = Math.round(mix(cool[2], hot[2], Math.pow(heat, 2.2)));
      return (blue << 16) | (green << 8) | red;
    });

    function paint(time) {
      const turn = time * 6;
      const boil = 0.5 + 0.3 * Math.sin(time * 1.3); // blends two patterns, so the gas churns
      for (let i = 0; i < total; i++) {
        if (edge[i] === 0) continue;
        const col = cols[i] + turn;
        const first = sunMap[rows[i] + (col & (MAP_WIDTH - 1))];
        const second = sunMap[rows[i] + ((col * 1 + 431 + time * 3) & (MAP_WIDTH - 1))];
        const heat = first * boil + second * (1 - boil) + front[i];
        pixels[i] = colors[heat < 0 ? 0 : heat > 255 ? 255 : heat | 0] | (edge[i] << 24);
      }
      ctx.putImageData(image, 0, 0);
    }
    return { picture, paint };
  }

  // THE MOON is a ball too. The big dark patches are the real "seas" of lava rock,
  // in the places you can see from Earth: [x, y, size].
  const SEAS = [
    [-0.28, -0.5, 0.31], [0.25, -0.45, 0.19], [0.42, -0.14, 0.23], [0.77, -0.29, 0.1],
    [0.68, 0.1, 0.15], [0.5, 0.25, 0.1], [-0.7, -0.12, 0.3], [-0.5, 0.12, 0.2],
    [-0.58, 0.42, 0.11], [-0.2, 0.36, 0.2], [0.06, -0.17, 0.1], [0, -0.82, 0.09],
  ];
  // Young craters, with bright dust thrown out in lines around them: [x, y, size, dust]
  const BRIGHT_CRATERS = [
    [-0.14, 0.68, 0.05, 0.75], [-0.33, -0.17, 0.05, 0.26], [-0.6, -0.14, 0.024, 0.2], [-0.67, -0.4, 0.024, 0.14],
  ];
  const MOON_SIZE = 340; // pixels across
  let moonMap = null; // made once, then shared by the night sky and the eclipse

  // Works out how high and how bright the ground is at every point
  function makeMoonMap(size) {
    const noise = makeNoise3D(12);
    const random = makeRandom(31);
    const height = new Float32Array(size * size);
    const bright = new Float32Array(size * size);
    const seaAt = new Float32Array(size * size);
    const place = (i) => ((i + 0.5) / size) * 2 - 1;

    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const x = place(col);
        const y = place(row);
        const far = x * x + y * y;
        if (far > 1) continue;
        const z = Math.sqrt(1 - far);
        const i = row * size + col;
        const rough = noise(x * 7 + 30, y * 7 + 30, z * 7 + 30, 5);
        const wobble = noise(x * 4 + 50, y * 4 + 50, z * 4 + 50, 4) - 0.5;
        let sea = 0;
        for (const [sx, sy, r] of SEAS) {
          sea = Math.max(sea, smooth(1.3, 0.75, distance(x - sx, y - sy) / r + wobble * 2.6 + (rough - 0.5) * 0.7));
        }
        let dust = 0;
        for (const [cx, cy, r, reach] of BRIGHT_CRATERS) {
          const away = distance(x - cx, y - cy);
          if (away > reach * 2.5) continue; // too far away for any dust
          const angle = Math.atan2(y - cy, x - cx);
          const line = noise(Math.cos(angle) * 11 + 80, Math.sin(angle) * 11 + 80, cx * 9, 2);
          dust += smooth(0.45, 0.8, line) * Math.exp((-away / reach) * 2.4) * reach * 1.1 + Math.exp(-away / r / 1.3) * 0.35;
        }
        seaAt[i] = sea;
        height[i] = rough * mix(0.055, 0.016, sea); // the seas are smooth
        bright[i] = mix(0.86, 0.45, sea) + (rough - 0.5) * 0.35 + wobble * 0.18 + dust * 0.5;
      }
    }

    function addCrater(cx, cy, r) {
      const cz = Math.sqrt(Math.max(0, 1 - cx * cx - cy * cy));
      const from = (v) => Math.max(0, Math.floor(((v - r * 1.7 + 1) / 2) * size));
      const to = (v) => Math.min(size - 1, Math.ceil(((v + r * 1.7 + 1) / 2) * size));
      for (let row = from(cy); row <= to(cy); row++) {
        for (let col = from(cx); col <= to(cx); col++) {
          const x = place(col);
          const y = place(row);
          const far = x * x + y * y;
          if (far > 1) continue;
          // Measuring in 3D makes craters near the edge look squashed, like they should
          const d = distance(x - cx, y - cy, Math.sqrt(1 - far) - cz) / r;
          const i = row * size + col;
          if (d < 1) height[i] += (Math.max(d * d, 0.22) - 0.79) * r * 0.3; // a bowl with a flat floor
          else if (d < 1.7) height[i] += Math.pow((1.7 - d) / 0.7, 2) * 0.28 * r * 0.3; // the rim
        }
      }
    }
    for (let i = 0; i < 520; i++) {
      const angle = random() * TAU;
      const far = Math.sqrt(random()) * 0.985;
      const x = Math.cos(angle) * far;
      const y = Math.sin(angle) * far;
      const r = 0.011 + Math.pow(random(), 5) * 0.085; // lots of small ones, a few big ones
      const spot = Math.floor(((y + 1) / 2) * size) * size + Math.floor(((x + 1) / 2) * size);
      if (seaAt[spot] > 0.4 && (r > 0.03 || random() < 0.7)) continue; // the seas have fewer
      addCrater(x, y, r);
    }
    for (const [x, y, r] of BRIGHT_CRATERS) addCrater(x, y, r);
    return { height, bright };
  }

  // Shines sunlight on the moon from one direction: [right, down, towards you]
  function makeMoon(sunlight) {
    const size = MOON_SIZE;
    moonMap = moonMap || makeMoonMap(size);
    const { height, bright } = moonMap;
    const strength = distance(...sunlight);
    const [lx, ly, lz] = sunlight.map((n) => n / strength);

    return paintPixels(size, (x, y) => {
      const far = distance(x, y);
      if (far >= 1) return [0, 0, 0, 0];
      const front = Math.sqrt(1 - far * far);
      const col = Math.floor(((x + 1) / 2) * size);
      const row = Math.floor(((y + 1) / 2) * size);
      const i = row * size + col;
      // Which way does the ground slope here? (Skipped right at the edge.)
      const solid = far < 0.985;
      const slopeX = solid ? ((height[i + 1] - height[i - 1]) * size) / 4 : 0;
      const slopeY = solid ? ((height[i + size] - height[i - size]) * size) / 4 : 0;
      let nx = x - slopeX * front;
      let ny = y - slopeY * front;
      const long = distance(nx, ny, front);
      const facing = Math.max(0, (nx * lx + ny * ly + front * lz) / long);
      // Dusty rock reflects light differently from a shiny ball: it looks flatter
      const dusty = (facing / (facing + Math.max(front / long, 0.12) + 0.001)) * 1.7;
      const light = Math.min(1.1, mix(facing, dusty, 0.6)) * bright[i] * 250;
      return [light + 9, light * 0.985 + 11, light * 0.95 + 21, clamp((1 - far) * size * 0.5)];
    });
  }

  // A GALAXY is a flat spinning disc. Its curved arms are full of young blue stars,
  // with dark dust along one side and pink clouds where new stars are born.
  function makeGalaxy(seed, size, arms, twist, coreColor, armColor) {
    const noise = makeNoise(seed);
    const random = makeRandom(seed);
    const curve = (far) => Math.log(far * 9 + 1) * twist;
    const canvas = paintPixels(size, (x, y) => {
      const far = distance(x, y);
      if (far >= 1) return [0, 0, 0, 0];
      const ragged = noise(x * 5 + 30, y * 5 + 30, 4) - 0.5;
      const clumps = noise(x * 17 + 60, y * 17 + 60, 3);
      const wave = (Math.atan2(y, x) - curve(far)) * arms + ragged * 2.4;
      const arm = Math.pow(0.5 + 0.5 * Math.cos(wave), 1.7);
      const lane = Math.pow(0.5 + 0.5 * Math.cos(wave + 1.15), 7) * smooth(0.05, 0.2, far); // the dust
      const disc = Math.exp(-far * 2.7) * smooth(1, 0.6, far);
      const light = disc * (0.34 + clumps * 0.3 + arm * (0.4 + clumps * 1.1)) * (1 - lane * 0.8) + Math.exp(-far * 13) * 0.5;
      const pink = arm * smooth(0.64, 0.8, clumps) * smooth(0.12, 0.3, far) * 0.6;
      const blue = smooth(0.04, 0.42, far) * (0.55 + arm * 0.45);
      const color = (i, glowing) => mix(mix(coreColor[i], armColor[i], blue), glowing, pink);
      return [color(0, 255), color(1, 120), color(2, 165), clamp(light * 1.25)];
    });

    // Single stars, scattered along the arms
    const ctx = canvas.getContext("2d");
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < size * 4; i++) {
      const far = Math.pow(random(), 0.7);
      const spread = (random() + random() + random() - 1.5) * 0.62;
      const angle = Math.floor(random() * arms) * (TAU / arms) + curve(far) + spread;
      ctx.fillStyle = `rgb(${far < 0.2 ? coreColor.join(" ") : "205 220 255"} / ${(1 - far) * (0.1 + random() * 0.55)})`;
      dot(ctx, (size / 2) * (1 + Math.cos(angle) * far * 0.93), (size / 2) * (1 + Math.sin(angle) * far * 0.93), 0.35 + random() * 0.5);
    }
    return canvas;
  }

  // ---------- PART 3: THE BACKGROUND ----------
  const skyCanvas = document.querySelector("#sky");
  const sky = skyCanvas.getContext("2d");
  let screen = { width: 0, height: 0, sharpness: 1 };
  let stillStars = null; // stars that don't twinkle, drawn once and reused
  let flyingStars = []; // stars with a real depth, which stretch when you scroll
  let galaxies = null;
  let nightMoon = null;
  let daySun = null;
  let clouds = null;

  const isDark = () => page.dataset.theme === "dark";

  // A fluffy cloud: lots of soft puffs, wide at the bottom and round on top
  function makeCloud(seed) {
    const random = makeRandom(seed);
    const canvas = makeCanvas(1560, 720); // drawn big, then shrunk, which keeps it smooth
    const ctx = canvas.getContext("2d");
    ctx.scale(3, 3);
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
    const picture = makeCanvas(520, 240);
    const shrink = picture.getContext("2d");
    shrink.imageSmoothingQuality = "high";
    shrink.drawImage(canvas, 0, 0, 520, 240);
    return picture;
  }

  const starAmount = () => Math.round(STARS * clamp((screen.width * screen.height) / 1100000 + 0.25));

  // Puts a star at a random place on the screen, "z" far away.
  // x and y are where it really is in space: farther stars are more spread out.
  function placeStar(star, random, z) {
    star.z = z;
    star.x = (random() - 0.5) * screen.width * 1.05 * z;
    star.y = (random() - 0.5) * screen.height * 1.05 * z;
    return star;
  }

  function buildFlyingStars() {
    const random = makeRandom(63);
    // Real stars have different colors: blue ones are hotter, orange ones are cooler
    const colors = ["255 255 255", "196 214 255", "255 238 214", "222 232 255", "255 214 170"];
    flyingStars = Array.from({ length: Math.round(starAmount() * 0.7) }, (_, i) =>
      placeStar({
        size: 0.55 + Math.pow(random(), 3) * 1.1,
        color: colors[i % 5],
        speed: 0.6 + random() * 1.3,
        start: random() * TAU,
        sparkle: i % 13 === 0, // these ones get a little cross of light
        shown: 1, // new stars fade in from 0
      }, random, mix(NEAR, FAR, random()))
    );
  }

  function buildNight() {
    const { width, height, sharpness } = screen;
    const random = makeRandom(7);
    const colors = ["255 255 255", "207 220 255", "255 236 207"];
    const amount = starAmount();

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

    for (let i = 0; i < amount * 0.6; i++) {
      ctx.fillStyle = `rgb(${colors[i % 3]} / ${0.2 + random() * 0.35})`;
      dot(ctx, random() * width, random() * height, 0.35 + random() * 0.45);
    }

    galaxies = galaxies || [
      { picture: makeGalaxy(21, 520, 2, 2.3, [255, 222, 172], [128, 160, 255]), core: "255 226 180", x: 0.82, y: 0.68, size: 0.46, flat: 0.5, tilt: -0.45, turn: 0.012, light: 0.9 },
      { picture: makeGalaxy(5, 340, 3, 1.9, [255, 212, 200], [186, 130, 240]), core: "255 214 204", x: 0.09, y: 0.74, size: 0.27, flat: 0.62, tilt: 0.6, turn: -0.016, light: 0.8 },
      { picture: makeGalaxy(88, 200, 2, 2.8, [240, 246, 255], [110, 196, 225]), core: "235 245 255", x: 0.2, y: 0.2, size: 0.13, flat: 0.28, tilt: 0.35, turn: 0.02, light: 0.85 },
    ];
    nightMoon = nightMoon || makeMoon([-0.6, -0.3, 0.62]);
  }

  function buildDay() {
    if (clouds) return;
    daySun = makeSun(200, [255, 208, 128], [255, 255, 242]);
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
      // The middle of a galaxy is a round ball of old stars, so it isn't squashed
      glow(sky, galaxy.x * width, galaxy.y * height, size * 0.1, galaxy.core, galaxy.light * (small ? 0.3 : 0.6));
    }

    drawFlyingStars(time, 1);
    if (!calm) drawShootingStar(time);
    sky.globalCompositeOperation = "source-over";

    // The moon hangs where the sun is in light mode. Phones get a dimmer one,
    // because their words can pass right over it.
    const moonX = width * 0.86;
    const moonY = Math.max(height * 0.24, 130);
    const moonSize = Math.min(width * 0.08, 54);
    glow(sky, moonX, moonY, moonSize * 4.5, "150 172 225", small ? 0.12 : 0.3);
    sky.globalAlpha = small ? 0.4 : 1;
    stamp(sky, nightMoon, moonX, moonY, moonSize * 2, moonSize * 2);
    sky.globalAlpha = 1;
  }

  // ----- Light speed -----
  // Each flying star has a real position in 3D space. Scrolling flies the camera
  // forwards or backwards past them. Like in a photo, anything moving quickly
  // leaves a line: from where the star was a moment ago to where it is now.
  const NEAR = 0.25;
  const FAR = 1.25;
  const TOP_SPEED = 0.75; // how much space the camera crosses each second
  const FULL_SCROLL = 2600; // pixels per second that count as full speed
  const SHUTTER = 0.13; // seconds of movement caught in each line
  const LONGEST = 130; // pixels
  let warp = 0; // the camera's speed, from -1 to 1
  let lastScroll = window.scrollY;

  function flyThroughStars(passed) {
    const scrolled = window.scrollY - lastScroll;
    lastScroll = window.scrollY;
    const goal = Math.max(-1, Math.min(1, scrolled / passed / FULL_SCROLL));
    // Speeds up quickly, then glides gently to a stop
    const change = Math.abs(goal) > Math.abs(warp) ? 9 : 3.2;
    warp += (goal - warp) * (1 - Math.exp(-change * passed));
    if (Math.abs(warp) < 0.006) warp = 0;

    for (const star of flyingStars) {
      star.shown = Math.min(1, star.shown + passed * 1.6);
      if (warp === 0) continue;
      star.z -= warp * TOP_SPEED * passed;
      const offScreen = Math.abs(star.x / star.z) > screen.width * 0.56 || Math.abs(star.y / star.z) > screen.height * 0.56;
      if (star.z < NEAR || star.z > FAR || offScreen) {
        // It has gone past us, so a new star fades in somewhere else
        placeStar(star, Math.random, warp > 0 ? mix(0.7, FAR, Math.random()) : mix(NEAR, 0.7, Math.random()));
        star.shown = 0;
      }
    }
  }

  function drawFlyingStars(time, strength, dayColor) {
    const middleX = screen.width / 2;
    const middleY = screen.height / 2;
    const speed = Math.abs(warp);
    sky.lineCap = "round";
    for (const star of flyingStars) {
      const x = middleX + star.x / star.z;
      const y = middleY + star.y / star.z;
      const twinkle = 0.5 + 0.5 * Math.sin(time * star.speed + star.start);
      const light = (0.4 + twinkle * 0.5) * star.shown * strength;
      const size = star.size * Math.min(1.5, Math.pow(star.z, -0.4)); // closer stars look bigger
      const color = dayColor || star.color;

      // Where was it a moment ago?
      const before = Math.max(NEAR * 0.6, star.z + warp * TOP_SPEED * SHUTTER * LIGHT_SPEED);
      let tailX = middleX + star.x / before - x;
      let tailY = middleY + star.y / before - y;
      const long = Math.hypot(tailX, tailY);
      if (long > LONGEST) {
        tailX *= LONGEST / long;
        tailY *= LONGEST / long;
      }
      if (long > 1.5) {
        const line = sky.createLinearGradient(x, y, x + tailX, y + tailY);
        line.addColorStop(0, `rgb(${color} / ${light * 0.85})`);
        line.addColorStop(1, `rgb(${color} / 0)`);
        sky.strokeStyle = line;
        sky.lineWidth = size * 1.5;
        sky.beginPath();
        sky.moveTo(x, y);
        sky.lineTo(x + tailX, y + tailY);
        sky.stroke();
      }
      if (dayColor) continue; // in the daytime you only see the lines
      sky.fillStyle = `rgb(${color} / ${light})`;
      dot(sky, x, y, size);
      if (star.sparkle && speed < 0.3) {
        const reach = size * (3 + twinkle * 5);
        sky.fillStyle = `rgb(${color} / ${light * 0.35 * (1 - speed / 0.3)})`;
        sky.fillRect(x - reach, y - 0.35, reach * 2, 0.7);
        sky.fillRect(x - 0.35, y - reach, 0.7, reach * 2);
      }
    }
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

    // The sun: a turning ball of gas, so bright that its light spills over the edge
    glow(sky, sunX, sunY, sunSize * 3.6, "255 206 112", 0.7);
    glow(sky, sunX, sunY, sunSize * 1.75, "255 244 206", 1);
    daySun.paint(time);
    stamp(sky, daySun.picture, sunX, sunY, sunSize * 2, sunSize * 2);
    glow(sky, sunX, sunY, sunSize * 1.5, "255 254 242", 0.95);
    // A faint ring, made when sunlight passes through ice high in the air
    const ringSize = sunSize * 2.9;
    const ring = sky.createRadialGradient(sunX, sunY, ringSize * 0.9, sunX, sunY, ringSize * 1.12);
    ring.addColorStop(0, "rgb(255 214 178 / 0)");
    ring.addColorStop(0.3, "rgb(255 226 196 / 0.4)");
    ring.addColorStop(0.55, "rgb(255 255 250 / 0.34)");
    ring.addColorStop(1, "rgb(214 232 255 / 0)");
    sky.fillStyle = ring;
    dot(sky, sunX, sunY, ringSize * 1.12);

    // In the daytime, scrolling makes faint streaks of light
    if (warp !== 0) drawFlyingStars(time, Math.min(1, Math.abs(warp) * 1.6) * 0.55, "92 138 214");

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
    buildFlyingStars();
    drawSky();
  }

  let lastSky = 0;
  function skyLoop(now) {
    requestAnimationFrame(skyLoop);
    // 30 pictures a second is plenty for slow movement, and saves battery.
    // Light speed is fast, so it gets every picture the screen can show.
    if (warp === 0 && now - lastSky < 31) return;
    const passed = Math.min((now - lastSky) / 1000, 0.1);
    lastSky = now;
    if (page.classList.contains("opening")) { // hidden by the eclipse
      lastScroll = window.scrollY;
      return;
    }
    if (passed <= 0) return;
    skyTime += passed;
    flyThroughStars(passed);
    drawSky();
  }

  resizeSky();
  new ResizeObserver(() => {
    if (skyCanvas.clientWidth !== screen.width || skyCanvas.clientHeight !== screen.height) resizeSky();
  }).observe(skyCanvas);
  // Redraw straight away when the dark mode button is pressed
  new MutationObserver(drawSky).observe(page, { attributeFilter: ["data-theme"] });
  if (!calm) requestAnimationFrame(skyLoop);

  // ---------- PART 4: THE ECLIPSE ----------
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
    const sun = makeSun(Math.min(detail, 380), [232, 72, 10], [255, 247, 196]);
    const moon = makeMoon([-0.72, 0.12, 0.6]); // lit from the left, where the sun is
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

      // The sun: the 3D ball turns while its gas churns
      if (covered < 1 && sunSize > 0) {
        if (t < EXPAND) {
          glow(ctx, 0, 0, sunSize * 2.2, "255 226 140", 1);
          ctx.fillStyle = "#fff8dc";
          dot(ctx, 0, 0, sunSize * 0.75);
        } else {
          sun.paint(t * 1.6);
          stamp(ctx, sun.picture, 0, 0, sunSize * 2, sunSize * 2);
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
