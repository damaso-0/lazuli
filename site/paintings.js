// Três quadros desenhados em canvas. São determinísticos: a mesma pintura sempre.

export const WIDTH = 1000;
export const HEIGHT = 1250;

function random(seed) {
  let s = seed;
  return () => ((s = (s * 48271) % 2147483647) / 2147483647);
}

function polygon(ctx, points, fill) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function vertical(ctx, y0, y1, ...stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  return g;
}

function horizontal(ctx, x0, x1, ...stops) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  return g;
}

/** Repinta a cena com pinceladas curtas, que pegam a cor de onde estão. */
function brush(ctx, seed, flow) {
  const next = random(seed);
  const { data } = ctx.getImageData(0, 0, WIDTH, HEIGHT);
  ctx.lineCap = "round";
  for (const [count, length, width, alpha] of [[9000, 26, 9, 0.5], [22000, 13, 4, 0.55]]) {
    for (let i = 0; i < count; i++) {
      const x = next() * WIDTH;
      const y = next() * HEIGHT;
      const p = ((y | 0) * WIDTH + (x | 0)) * 4;
      const shift = (next() - 0.5) * 26;
      const angle = flow(x, y) + (next() - 0.5) * 0.7;
      const dx = Math.cos(angle) * length * (0.4 + next() * 0.6) * 0.5;
      const dy = Math.sin(angle) * length * (0.4 + next() * 0.6) * 0.5;
      ctx.strokeStyle = `rgba(${data[p] + shift},${data[p + 1] + shift},${data[p + 2] + shift},${alpha})`;
      ctx.lineWidth = width * (0.5 + next() * 0.5);
      ctx.beginPath();
      ctx.moveTo(x - dx, y - dy);
      ctx.lineTo(x + dx, y + dy);
      ctx.stroke();
    }
  }
}

/** Arcada em perspectiva sob um céu de lápis-lazúli. */
function arcade(ctx) {
  const horizon = 800;
  const vx = 210;
  const wall = 830;
  const at = (z, v, x = wall) => [vx + x / z, horizon + (480 * (1 - v) - 800 * v) / z];

  ctx.fillStyle = vertical(ctx, 0, horizon, [0, "#14236b"], [0.45, "#2647a8"], [0.8, "#6f93c9"], [1, "#e9cf9c"]);
  ctx.fillRect(0, 0, WIDTH, horizon);
  ctx.fillStyle = "#f6d98a";
  ctx.beginPath();
  ctx.arc(175, 430, 58, 0, 7);
  ctx.fill();

  // Colinas e torre distantes
  polygon(ctx, [[0, 742], [90, 716], [210, 752], [330, 730], [420, 770], [420, horizon], [0, horizon]], "#2b4483");
  polygon(ctx, [[70, 590], [128, 590], [128, horizon], [70, horizon]], "#d7a877");
  polygon(ctx, [[104, 590], [128, 590], [128, horizon], [104, horizon]], "#8c5f63");
  polygon(ctx, [[62, 590], [99, 540], [136, 590]], "#a34a35");

  ctx.fillStyle = vertical(ctx, horizon, HEIGHT, [0, "#e3b468"], [1, "#c98338"]);
  ctx.fillRect(0, horizon, WIDTH, HEIGHT - horizon);

  // Fachada
  polygon(ctx, [at(0.9, 0), at(0.9, 1), at(7, 1), at(7, 0)], horizontal(ctx, 300, 1000, [0, "#d9a981"], [1, "#f3dcb8"]));
  for (const [low, high, color] of [[0.94, 1, "#fff0d2"], [0.915, 0.94, "#a8745c"], [0.78, 0.795, "#c08d6b"]]) {
    polygon(ctx, [at(0.9, low), at(0.9, high), at(7, high), at(7, low)], color);
  }
  for (let i = 5; i >= 0; i--) {
    const a = 1.02 + i * 0.98;
    const b = a + 0.68;
    const curve = (x) => {
      const points = [at(a, 0, x), at(a, 0.5, x)];
      for (let t = 0; t <= 24; t++) {
        const angle = Math.PI * (1 - t / 24);
        points.push(at((a + b) / 2 + (Math.cos(angle) * (b - a)) / 2, 0.5 + 0.2 * Math.sin(angle), x));
      }
      return [...points, at(b, 0, x)];
    };
    const front = curve(wall);
    polygon(ctx, front, "#8a5a55");
    // Interior visto pelo vão; o recorte deixa à mostra a espessura da parede.
    ctx.save();
    ctx.beginPath();
    front.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.clip();
    polygon(ctx, curve(wall + 130), "#1b2050");
    ctx.restore();
  }

  // Sombra que invade a praça pela esquerda
  polygon(ctx, [[0, 985], [560, 1075], [650, 1130], [420, HEIGHT], [0, HEIGHT]], "#6b3f45");
  // Figura e sua sombra comprida
  polygon(ctx, [[318, 1002], [338, 1002], [640, 1058], [628, 1068]], "#8d5238");
  polygon(ctx, [[312, 1004], [320, 930], [336, 930], [344, 1004]], "#b3322b");
  ctx.fillStyle = "#3a2030";
  ctx.beginPath();
  ctx.arc(328, 917, 13, 0, 7);
  ctx.fill();

  brush(ctx, 11, (x, y) => (y < horizon ? Math.sin(x / 170) * 0.35 + Math.cos(y / 120) * 0.3 : 0.12));
}

/** Escada ao sol entre planos de cor. */
function stairs(ctx) {
  ctx.fillStyle = vertical(ctx, 0, 620, [0, "#1f6fae"], [1, "#7fc3d6"]);
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  polygon(ctx, [[0, 170], [610, 170], [610, HEIGHT], [0, HEIGHT]], "#d2386f");
  polygon(ctx, [[610, 330], [WIDTH, 250], [WIDTH, HEIGHT], [610, HEIGHT]], "#8e1f52");
  // Sombra diagonal na parede e porta em arco
  polygon(ctx, [[0, 170], [330, 170], [0, 640]], "#a82559");
  ctx.fillStyle = "#4b1238";
  ctx.beginPath();
  ctx.arc(790, 500, 78, Math.PI, 0);
  ctx.lineTo(868, 700);
  ctx.lineTo(712, 700);
  ctx.fill();
  polygon(ctx, [[738, 500], [790, 446], [790, 700], [738, 700]], "#f0a23c");

  // Degraus: piso claro, espelho médio, lateral escura
  const count = 9;
  const [w, h, depth, rise] = [78, 58, 210, 74];
  for (let i = count - 1; i >= 0; i--) {
    const x = 40 + i * w;
    const y = 1160 - i * h;
    polygon(ctx, [[x, y], [x, y - h], [x + depth, y - h - rise], [x + depth, y - rise]], "#e9764f");
    polygon(ctx, [[x, y - h], [x + w, y - h], [x + w + depth, y - h - rise], [x + depth, y - h - rise]], "#ffd9a8");
    polygon(ctx, [[x, HEIGHT], [x, y - h], [x + w, y - h], [x + w, HEIGHT]], "#b5432f");
  }
  polygon(ctx, [[40 + count * w, HEIGHT], [40 + count * w, 1160 - count * h], [WIDTH, 1160 - count * h - rise], [WIDTH, HEIGHT]], "#7a2536");
  // Espelho d'água
  ctx.fillStyle = vertical(ctx, 1165, HEIGHT, [0, "#2a8fa3"], [1, "#125a78"]);
  ctx.fillRect(0, 1165, WIDTH, HEIGHT - 1165);
  polygon(ctx, [[90, 1185], [520, 1185], [500, 1194], [110, 1194]], "#f2b98f");

  brush(ctx, 23, (x, y) => (y > 1165 ? 0 : x < 610 ? 1.35 : 1.8));
}

/** Pigmentos em tigelas, dentro de um nicho. */
function pigments(ctx) {
  ctx.fillStyle = horizontal(ctx, 0, WIDTH, [0, "#3f5a49"], [1, "#16241f"]);
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  // Nicho em arco
  const niche = (inset, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(500, 480, 380 - inset, Math.PI, 0);
    ctx.lineTo(880 - inset, 930);
    ctx.lineTo(120 + inset, 930);
    ctx.fill();
  };
  niche(0, "#8c9a78");
  niche(26, horizontal(ctx, 140, 860, [0, "#0d1613"], [0.45, "#1d322a"], [1, "#4a6652"]));

  ctx.fillStyle = vertical(ctx, 930, HEIGHT, [0, "#d8c79c"], [0.12, "#b39a66"], [1, "#54452b"]);
  ctx.fillRect(0, 930, WIDTH, HEIGHT - 930);

  const next = random(5);
  const bowl = (cx, cy, r, light, mid, dark, clay) => {
    ctx.fillStyle = "rgba(38,28,16,.55)";
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.5, cy + r * 0.72, r * 1.15, r * 0.2, 0, 0, 7);
    ctx.fill();
    // Corpo
    ctx.fillStyle = horizontal(ctx, cx - r, cx + r, [0, clay[0]], [0.35, clay[1]], [1, clay[2]]);
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.bezierCurveTo(cx - r, cy + r * 0.62, cx - r * 0.45, cy + r * 0.78, cx, cy + r * 0.78);
    ctx.bezierCurveTo(cx + r * 0.45, cy + r * 0.78, cx + r, cy + r * 0.62, cx + r, cy);
    ctx.fill();
    ctx.fillStyle = clay[1];
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.24, 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.93, r * 0.2, 0, 0, 7);
    ctx.fill();
    // Monte de pigmento
    ctx.fillStyle = horizontal(ctx, cx - r * 0.85, cx + r * 0.85, [0, mid], [0.3, light], [0.55, mid], [1, dark]);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.88, cy + 4);
    ctx.bezierCurveTo(cx - r * 0.45, cy - r * 0.1, cx - r * 0.2, cy - r * 0.72, cx, cy - r * 0.74);
    ctx.bezierCurveTo(cx + r * 0.2, cy - r * 0.72, cx + r * 0.45, cy - r * 0.1, cx + r * 0.88, cy + 4);
    ctx.ellipse(cx, cy + 4, r * 0.88, r * 0.17, 0, 0, Math.PI);
    ctx.fill();
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = next() > 0.5 ? light : mid;
      const a = next() * 6.28;
      ctx.fillRect(cx + Math.cos(a) * r * (1.05 + next() * 0.4), cy + r * 0.78 + Math.sin(a) * r * 0.16, 4, 3);
    }
  };
  const clay = ["#e2b98c", "#c48a5e", "#5f3826"];
  const stone = ["#f0ead6", "#cfc4a5", "#6b6248"];
  bowl(655, 905, 168, "#3fb58c", "#13865f", "#0a4a3a", stone);
  bowl(300, 960, 150, "#ffc94d", "#dd9a1c", "#8a5510", clay);
  bowl(560, 1075, 128, "#ee5a3a", "#c22f1f", "#6e1712", stone);

  brush(ctx, 37, (x, y) => (y > 930 ? 0.05 : Math.atan2(y - 480, x - 500) + 1.57));
}

export const paintings = [
  { id: "arcada", title: "Arcada ao entardecer", paint: arcade },
  { id: "escada", title: "Escada ao sol", paint: stairs },
  { id: "pigmentos", title: "Nicho com pigmentos", paint: pigments },
];
