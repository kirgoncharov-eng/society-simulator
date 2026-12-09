/* ---------- feature geography: two southern bays, one watershed ---------- */

function twoBayShore(x, y) {
  const land = 390 * (1 - Math.hypot((x + 12) / 447, (y + 32) / 420));
  const westBay = Math.hypot((x + 204) / 1.04, (y - 303) / 1.11) - 145;
  const eastBay = Math.hypot((x - 195) / 1.15, (y - 290) / 1.06) - 132;
  return Math.min(land, westBay, eastBay);
}

function twoBayRiver(y, phase) {
  return 158 + Math.sin(y * 0.012 + phase) * 24 + Math.sin(y * 0.021) * 5;
}

function twoBayRelief(x, y, inland, texture) {
  const spine = x - (14 - y * 0.19 + Math.sin(y / 89) * 20);
  const ridge = Math.exp(-((spine / 102) ** 2));
  const north = Math.exp(-(((y + 170) / 132) ** 2));
  const south = Math.exp(-(((y - 101) / 126) ** 2));
  const pass = 1 - 0.72 * Math.exp(-(((y + 28) / 58) ** 2));
  const coast = clamp(inland / 155, 0, 1);
  const foothills = Math.exp(-((spine / 224) ** 2)) * 0.11;
  return 0.27 + coast * (0.08 + foothills + 0.50 * ridge * Math.max(north, south) * pass)
    + (texture - 0.5) * (0.08 + 0.05 * coast);
}
