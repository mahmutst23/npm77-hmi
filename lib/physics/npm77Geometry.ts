/**
 * NPM-77 Yakıt Pin Geometrisi — FSAR Kaynaklı Parametreler
 * Kaynak: NuScale Power Module Final Safety Analysis Report
 * Analiz Tipi: Steady-State Radyal Sıcaklık Dağılımı
 */

export const NPM77_GEOMETRY = {
  // ─── Yakıt Pellet ───────────────────────────────────────────────
  /** Yakıt pellet dış çapı [m] */
  fuelPelletDiameter: 8.115e-3,
  /** Yakıt pellet dış yarıçapı [m] */
  fuelPelletRadius: 8.115e-3 / 2,

  // ─── Clad ───────────────────────────────────────────────────────
  /** Clad iç çapı [m] */
  cladInnerDiameter: 8.280e-3,
  /** Clad iç yarıçapı [m] */
  cladInnerRadius: 8.280e-3 / 2,
  /** Clad dış çapı [m] */
  cladOuterDiameter: 9.500e-3,
  /** Clad dış yarıçapı [m] */
  cladOuterRadius: 9.500e-3 / 2,

  // ─── Gap ────────────────────────────────────────────────────────
  /** Gap kalınlığı [m] = (clad_iç - pellet_dış) / 2 */
  gapThickness: (8.280e-3 - 8.115e-3) / 2,

  // ─── Clad Kalınlığı ─────────────────────────────────────────────
  /** Clad kalınlığı [m] */
  cladThickness: (9.500e-3 - 8.280e-3) / 2,

  // ─── Aktif Çekirdek ─────────────────────────────────────────────
  /** Aktif yakıt yüksekliği [m] */
  activeFuelLength: 2.000,

  // ─── Güç Parametreleri ─────────────────────────────────────────
  /** Nominal ortalama lineer ısı üretim hızı [W/m] */
  nominalLinearHeatRate: 8.20e3,
  /** Maksimum lineer ısı üretim hızı [W/m] */
  maxLinearHeatRate: 15.26e3,

  // ─── Soğutucu Koşulları ─────────────────────────────────────────
  /** Soğutucu giriş sıcaklığı [°C] */
  coolantInletTemp: 195.0,
  /** Soğutucu ortalama sıcaklığı [°C] */
  coolantAvgTemp: 215.6,
  /** Sistem basıncı [MPa] */
  systemPressure: 12.76,

  // ─── Malzeme Bilgisi ────────────────────────────────────────────
  /** Yakıt malzemesi */
  fuelMaterial: "UO2 (Sintered)",
  /** Maksimum U-235 zenginleştirme [%] */
  maxEnrichment: 4.95,
  /** Clad malzemesi */
  cladMaterial: "M5 (Zr-Nb alloy, FRAMATOME)",
  /** Gap dolgu gazı */
  gapGas: "Helium",
} as const;

/** Türetilmiş geometrik değerler */
export const NPM77_DERIVED = {
  /** Yakıt kesit alanı [m²] */
  fuelCrossSection: Math.PI * Math.pow(NPM77_GEOMETRY.fuelPelletRadius, 2),

  /** Hacimsel ısı üretim hızı — nominal [W/m³] */
  nominalVolumetricHeat:
    NPM77_GEOMETRY.nominalLinearHeatRate /
    (Math.PI * Math.pow(NPM77_GEOMETRY.fuelPelletRadius, 2)),

  /** Hacimsel ısı üretim hızı — maksimum [W/m³] */
  maxVolumetricHeat:
    NPM77_GEOMETRY.maxLinearHeatRate /
    (Math.PI * Math.pow(NPM77_GEOMETRY.fuelPelletRadius, 2)),
} as const;

export type PowerMode = "nominal" | "maximum";
