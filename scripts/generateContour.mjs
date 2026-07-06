/**
 * NPM-77 Yakıt Pini Termal Contour — SVG Oluşturucu
 * Çalıştır: node scripts/generateContour.mjs
 */

import { writeFileSync } from "fs";

// ─── Geometri (mm) ────────────────────────────────────────────────────────────
const R_FUEL  = 4.0575;   // mm
const R_GAP_O = 4.140;    // mm
const R_CLAD_O = 4.750;   // mm

// ─── Sıcaklık Verileri (maksimum durum, API'den) ─────────────────────────────
const T_CENTER      = 593.7;
const T_FUEL_SURF   = 416.3;
const T_CLAD_INNER  = 233.6;
const T_CLAD_OUTER  = 213.3;
const T_COOLANT     = 195.0;
const T_MIN         = 195.0;
const T_MAX         = 593.7;

// ─── SVG Boyutları ────────────────────────────────────────────────────────────
const SVG_W = 900;
const SVG_H = 600;
const PIN_HEIGHT = 420;  // piksel
const PIN_X = 80;        // sol kenar
const SCALE = PIN_HEIGHT / (R_CLAD_O * 2 + 2);  // mm → piksel

// ─── Sıcaklık → Renk (Jet Colormap) ─────────────────────────────────────────
function tempToColor(T) {
  const t = Math.max(0, Math.min(1, (T - T_MIN) / (T_MAX - T_MIN)));
  let r, g, b;
  if (t < 0.125) {
    r = 0; g = 0; b = 0.5 + 4 * t;
  } else if (t < 0.375) {
    r = 0; g = 4 * (t - 0.125); b = 1;
  } else if (t < 0.625) {
    r = 4 * (t - 0.375); g = 1; b = 1 - 4 * (t - 0.375);
  } else if (t < 0.875) {
    r = 1; g = 1 - 4 * (t - 0.625); b = 0;
  } else {
    r = 1 - 4 * (t - 0.875); g = 0; b = 0;
  }
  const toHex = v => Math.round(Math.max(0, Math.min(255, v * 255))).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// ─── Radyal sıcaklık interpolasyonu ──────────────────────────────────────────
function tempAtR(r_mm) {
  if (r_mm <= R_FUEL) {
    // Parabolik profil yakıt içinde
    const t = r_mm / R_FUEL;
    return T_CENTER - (T_CENTER - T_FUEL_SURF) * t * t;
  } else if (r_mm <= R_GAP_O) {
    const t = (r_mm - R_FUEL) / (R_GAP_O - R_FUEL);
    return T_FUEL_SURF - (T_FUEL_SURF - T_CLAD_INNER) * t;
  } else if (r_mm <= R_CLAD_O) {
    const t = (r_mm - R_GAP_O) / (R_CLAD_O - R_GAP_O);
    return T_CLAD_INNER - (T_CLAD_INNER - T_CLAD_OUTER) * t;
  }
  return T_COOLANT;
}

// ─── SVG Parçalarını Oluştur ──────────────────────────────────────────────────

const centerX = PIN_X + R_CLAD_O * SCALE + 10;
const centerY = SVG_H / 2;
const pinTop  = centerY - PIN_HEIGHT / 2;

// Gradient tanımları
function makeGradient(id, stops) {
  const stopTags = stops.map(([offset, color]) =>
    `<stop offset="${offset}" stop-color="${color}"/>`
  ).join("\n        ");
  return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0">
        ${stopTags}
      </linearGradient>`;
}

// Yakıt renk gradientleri (10 dilim)
const fuelGrads = [];
const N = 20;
for (let i = 0; i < N; i++) {
  const r1 = (i / N) * R_FUEL;
  const r2 = ((i + 1) / N) * R_FUEL;
  const c1 = tempToColor(tempAtR(r1));
  const c2 = tempToColor(tempAtR(r2));
  fuelGrads.push(`<linearGradient id="fg${i}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="${c1}"/>
        <stop offset="1" stop-color="${c2}"/>
      </linearGradient>`);
}

// Colorbar için gradient
const cbStops = [];
for (let i = 0; i <= 10; i++) {
  const t = i / 10;
  const T = T_MIN + t * (T_MAX - T_MIN);
  cbStops.push([`${t * 100}%`, tempToColor(T)]);
}

// ─── Renk Çubuğu (colorbar) için değerler ────────────────────────────────────
const cbX = SVG_W - 100;
const cbY = 80;
const cbH = PIN_HEIGHT;
const cbW = 28;

// ─── Pin dikdörtgenleri ───────────────────────────────────────────────────────
function pinRect(r_inner_mm, r_outer_mm, color, label) {
  const x1 = centerX - r_outer_mm * SCALE;
  const x2 = centerX - r_inner_mm * SCALE;
  const w  = (r_outer_mm - r_inner_mm) * SCALE;
  const mirror_x = centerX + r_inner_mm * SCALE;
  return {
    left:  `<rect x="${x1.toFixed(1)}" y="${pinTop.toFixed(1)}" width="${w.toFixed(1)}" height="${PIN_HEIGHT}" fill="${color}"/>`,
    right: `<rect x="${mirror_x.toFixed(1)}" y="${pinTop.toFixed(1)}" width="${w.toFixed(1)}" height="${PIN_HEIGHT}" fill="${color}"/>`,
  };
}

// Yakıt dilimlerini oluştur
let fuelLeftRects = "";
let fuelRightRects = "";
for (let i = 0; i < N; i++) {
  const r1 = (i / N) * R_FUEL;
  const r2 = ((i + 1) / N) * R_FUEL;
  const x1L = centerX - r2 * SCALE;
  const xR  = centerX + r1 * SCALE;
  const w   = (r2 - r1) * SCALE;
  fuelLeftRects  += `<rect x="${x1L.toFixed(1)}" y="${pinTop.toFixed(1)}" width="${w.toFixed(1)}" height="${PIN_HEIGHT}" fill="url(#fg${i})"/>\n    `;
  fuelRightRects += `<rect x="${xR.toFixed(1)}" y="${pinTop.toFixed(1)}" width="${w.toFixed(1)}" height="${PIN_HEIGHT}" fill="url(#fg${i})"/>\n    `;
}

// Gap rengi
const gapColor = tempToColor((T_FUEL_SURF + T_CLAD_INNER) / 2);
const gapL = pinRect(R_FUEL, R_GAP_O, gapColor, "Gap");

// Clad rengi (gradient)
const cladColor1 = tempToColor(T_CLAD_INNER);
const cladColor2 = tempToColor(T_CLAD_OUTER);

// Colorbar label değerleri
const cbLabels = [];
for (let i = 0; i <= 5; i++) {
  const t = i / 5;
  const T = T_MIN + t * (T_MAX - T_MIN);
  const y = cbY + cbH - t * cbH;
  cbLabels.push(`<text x="${cbX + cbW + 8}" y="${y.toFixed(1)}" font-size="12" fill="#ccc" dominant-baseline="middle">${T.toFixed(0)}</text>`);
}

// ─── Annotation çizgileri ─────────────────────────────────────────────────────
const annoX = centerX + R_CLAD_O * SCALE + 20;
function annoLine(r_mm, label, T, yOff = 0) {
  const x1 = centerX + r_mm * SCALE;
  const y  = centerY + yOff;
  const color = tempToColor(T);
  return `
    <line x1="${x1.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(annoX).toFixed(1)}" y2="${y.toFixed(1)}" 
          stroke="#666" stroke-width="1" stroke-dasharray="4,3"/>
    <circle cx="${x1.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="${color}" stroke="white" stroke-width="1"/>
    <text x="${(annoX + 5).toFixed(1)}" y="${y.toFixed(1)}" font-size="12" fill="#ddd" dominant-baseline="middle">
      ${label} = ${T.toFixed(1)}°C
    </text>`;
}

// ─── Tam SVG ─────────────────────────────────────────────────────────────────
const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${SVG_W}" height="${SVG_H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    ${fuelGrads.join("\n    ")}
    
    <!-- Gap gradient -->
    <linearGradient id="gapGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${tempToColor(T_FUEL_SURF)}"/>
      <stop offset="1" stop-color="${tempToColor(T_CLAD_INNER)}"/>
    </linearGradient>
    
    <!-- Clad gradient -->
    <linearGradient id="cladGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${tempToColor(T_CLAD_INNER)}"/>
      <stop offset="1" stop-color="${tempToColor(T_CLAD_OUTER)}"/>
    </linearGradient>
    
    <!-- Colorbar gradient -->
    <linearGradient id="cbGrad" x1="0" y1="1" x2="0" y2="0">
      ${cbStops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("\n      ")}
    </linearGradient>
  </defs>
  
  <!-- Arka plan -->
  <rect width="${SVG_W}" height="${SVG_H}" fill="#0f172a"/>
  
  <!-- Başlık -->
  <text x="${SVG_W/2}" y="30" text-anchor="middle" font-size="16" font-weight="bold" fill="white" font-family="Arial">
    NPM-77 Yakıt Pini — Radyal Termal Contour (Maksimum Güç: 15.26 kW/m)
  </text>
  <text x="${SVG_W/2}" y="52" text-anchor="middle" font-size="12" fill="#94a3b8" font-family="Arial">
    Steady-State Analiz · IAEA-TECDOC-1534 · Axisymmetric Model
  </text>
  
  <!-- Soğutucu arka planı -->
  <rect x="${(PIN_X).toFixed(1)}" y="${pinTop.toFixed(1)}" 
        width="${(2 * R_CLAD_O * SCALE + 20).toFixed(1)}" height="${PIN_HEIGHT}"
        fill="${tempToColor(T_COOLANT)}" opacity="0.3"/>
  
  <!-- Clad — sol -->
  <rect x="${(centerX - R_CLAD_O * SCALE).toFixed(1)}" y="${pinTop.toFixed(1)}" 
        width="${((R_CLAD_O - R_GAP_O) * SCALE).toFixed(1)}" height="${PIN_HEIGHT}" 
        fill="url(#cladGrad)"/>
  <!-- Clad — sağ (mirror) -->
  <rect x="${(centerX + R_GAP_O * SCALE).toFixed(1)}" y="${pinTop.toFixed(1)}" 
        width="${((R_CLAD_O - R_GAP_O) * SCALE).toFixed(1)}" height="${PIN_HEIGHT}" 
        fill="url(#cladGrad)" transform="scale(-1,1) translate(${(-2 * (centerX + R_GAP_O * SCALE) - (R_CLAD_O - R_GAP_O) * SCALE).toFixed(1)},0)"/>
  
  <!-- Gap — sol -->
  <rect x="${(centerX - R_GAP_O * SCALE).toFixed(1)}" y="${pinTop.toFixed(1)}" 
        width="${((R_GAP_O - R_FUEL) * SCALE).toFixed(1)}" height="${PIN_HEIGHT}" 
        fill="url(#gapGrad)"/>
  <!-- Gap — sağ -->
  <rect x="${(centerX + R_FUEL * SCALE).toFixed(1)}" y="${pinTop.toFixed(1)}" 
        width="${((R_GAP_O - R_FUEL) * SCALE).toFixed(1)}" height="${PIN_HEIGHT}" 
        fill="url(#gapGrad)"/>
  
  <!-- Yakıt dilimler — sol -->
  ${fuelLeftRects}
  
  <!-- Yakıt dilimler — sağ -->
  ${fuelRightRects}
  
  <!-- Simetri ekseni -->
  <line x1="${centerX.toFixed(1)}" y1="${(pinTop - 10).toFixed(1)}" 
        x2="${centerX.toFixed(1)}" y2="${(pinTop + PIN_HEIGHT + 10).toFixed(1)}" 
        stroke="white" stroke-width="1" stroke-dasharray="6,4" opacity="0.4"/>
  <text x="${centerX.toFixed(1)}" y="${(pinTop - 18).toFixed(1)}" 
        text-anchor="middle" font-size="10" fill="#94a3b8" font-family="Arial">r = 0</text>
  
  <!-- Bölge sınır çizgileri -->
  <line x1="${(centerX - R_FUEL * SCALE).toFixed(1)}" y1="${(pinTop - 5).toFixed(1)}" 
        x2="${(centerX - R_FUEL * SCALE).toFixed(1)}" y2="${(pinTop + PIN_HEIGHT + 5).toFixed(1)}" 
        stroke="#f59e0b" stroke-width="1" stroke-dasharray="3,3" opacity="0.8"/>
  <line x1="${(centerX + R_FUEL * SCALE).toFixed(1)}" y1="${(pinTop - 5).toFixed(1)}" 
        x2="${(centerX + R_FUEL * SCALE).toFixed(1)}" y2="${(pinTop + PIN_HEIGHT + 5).toFixed(1)}" 
        stroke="#f59e0b" stroke-width="1" stroke-dasharray="3,3" opacity="0.8"/>
  <line x1="${(centerX - R_CLAD_O * SCALE).toFixed(1)}" y1="${(pinTop - 5).toFixed(1)}" 
        x2="${(centerX - R_CLAD_O * SCALE).toFixed(1)}" y2="${(pinTop + PIN_HEIGHT + 5).toFixed(1)}" 
        stroke="#8b5cf6" stroke-width="1.5" stroke-dasharray="3,3" opacity="0.8"/>
  <line x1="${(centerX + R_CLAD_O * SCALE).toFixed(1)}" y1="${(pinTop - 5).toFixed(1)}" 
        x2="${(centerX + R_CLAD_O * SCALE).toFixed(1)}" y2="${(pinTop + PIN_HEIGHT + 5).toFixed(1)}" 
        stroke="#8b5cf6" stroke-width="1.5" stroke-dasharray="3,3" opacity="0.8"/>
  
  <!-- Bölge etiketleri -->
  <text x="${centerX.toFixed(1)}" y="${(pinTop + PIN_HEIGHT + 30).toFixed(1)}" 
        text-anchor="middle" font-size="11" fill="#f59e0b" font-family="Arial" font-weight="bold">UO₂ (Yakıt)</text>
  <text x="${(centerX - (R_FUEL + R_GAP_O) / 2 * SCALE).toFixed(1)}" y="${(pinTop + PIN_HEIGHT + 30).toFixed(1)}" 
        text-anchor="middle" font-size="10" fill="#06b6d4" font-family="Arial">He Gap</text>
  <text x="${(centerX + (R_FUEL + R_GAP_O) / 2 * SCALE).toFixed(1)}" y="${(pinTop + PIN_HEIGHT + 30).toFixed(1)}" 
        text-anchor="middle" font-size="10" fill="#06b6d4" font-family="Arial">He Gap</text>
  <text x="${(centerX - (R_GAP_O + R_CLAD_O) / 2 * SCALE).toFixed(1)}" y="${(pinTop + PIN_HEIGHT + 30).toFixed(1)}" 
        text-anchor="middle" font-size="10" fill="#8b5cf6" font-family="Arial">M5 Clad</text>
  <text x="${(centerX + (R_GAP_O + R_CLAD_O) / 2 * SCALE).toFixed(1)}" y="${(pinTop + PIN_HEIGHT + 30).toFixed(1)}" 
        text-anchor="middle" font-size="10" fill="#8b5cf6" font-family="Arial">M5 Clad</text>
  
  <!-- Anotasyon çizgileri (sağ taraf) -->
  ${annoLine(0, "T_center", T_CENTER, -140)}
  ${annoLine(R_FUEL * 0.7, "T (r=2.8mm)", 505.0, -70)}
  ${annoLine(R_FUEL, "T_fuel_surface", T_FUEL_SURF, 0)}
  ${annoLine(R_GAP_O, "T_clad_inner", T_CLAD_INNER, 70)}
  ${annoLine(R_CLAD_O, "T_clad_outer", T_CLAD_OUTER, 140)}
  
  <!-- Colorbar -->
  <rect x="${cbX}" y="${cbY}" width="${cbW}" height="${cbH}" 
        fill="url(#cbGrad)" rx="3" stroke="#334155" stroke-width="1"/>
  <text x="${cbX + cbW/2}" y="${cbY - 15}" text-anchor="middle" 
        font-size="12" fill="#94a3b8" font-family="Arial">T (°C)</text>
  ${cbLabels.join("\n  ")}
  
  <!-- r ekseni oku -->
  <line x1="${(centerX - R_CLAD_O * SCALE - 5).toFixed(1)}" y1="${(pinTop + PIN_HEIGHT + 50).toFixed(1)}" 
        x2="${(centerX + R_CLAD_O * SCALE + 5).toFixed(1)}" y2="${(pinTop + PIN_HEIGHT + 50).toFixed(1)}" 
        stroke="#64748b" stroke-width="1.5" marker-end="url(#arrow)"/>
  <text x="${(centerX).toFixed(1)}" y="${(pinTop + PIN_HEIGHT + 68).toFixed(1)}" 
        text-anchor="middle" font-size="12" fill="#64748b" font-family="Arial">r (mm)</text>
  
  <!-- r ekseni değerleri -->
  ${[-R_CLAD_O, -R_GAP_O, -R_FUEL, 0, R_FUEL, R_GAP_O, R_CLAD_O].map(r => {
    const x = centerX + r * SCALE;
    return `<line x1="${x.toFixed(1)}" y1="${(pinTop + PIN_HEIGHT + 46).toFixed(1)}" x2="${x.toFixed(1)}" y2="${(pinTop + PIN_HEIGHT + 54).toFixed(1)}" stroke="#64748b" stroke-width="1"/>
    <text x="${x.toFixed(1)}" y="${(pinTop + PIN_HEIGHT + 64).toFixed(1)}" text-anchor="middle" font-size="10" fill="#64748b" font-family="Arial">${Math.abs(r).toFixed(2)}</text>`;
  }).join("\n  ")}
  
  <!-- Defs için ok ucu -->
  <defs>
    <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
      <path d="M0,0 L0,6 L8,3 z" fill="#64748b"/>
    </marker>
  </defs>
</svg>`;

writeFileSync("NPM77_Termal_Contour.svg", svg);
console.log("✅ NPM77_Termal_Contour.svg oluşturuldu.");
console.log("📁 C:/Users/mahmu/Desktop/npm77-hmi/NPM77_Termal_Contour.svg");
