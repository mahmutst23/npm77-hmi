/**
 * NPM-77 Yakıt Termal Analiz Raporu — DOCX Oluşturucu
 * Çalıştırmak için: node scripts/generateReport.mjs
 */

import {
  Document, Packer, Paragraph, Table, TableRow, TableCell,
  TextRun, HeadingLevel, AlignmentType, BorderStyle,
  WidthType, ShadingType, TableLayoutType, Header,
  PageNumber, NumberFormat
} from "docx";
import { writeFileSync } from "fs";

// ─── NPM-77 Sabit Değerleri ──────────────────────────────────────────────────
const GEO = {
  fuelPelletDiameter_mm: 8.115,
  cladInnerDiameter_mm: 8.280,
  cladOuterDiameter_mm: 9.500,
  gapThickness_mm: 0.0825,
  cladThickness_mm: 0.610,
  activeFuelLength_mm: 2000,
  nominalLinearHeat_kWm: 8.20,
  maxLinearHeat_kWm: 15.26,
  coolantInletTemp_C: 195.0,
  systemPressure_MPa: 12.76,
  fuelMaterial: "UO\u2082 (Sintered, max %4.95 U-235)",
  cladMaterial: "M5 (Zr-1%Nb, FRAMATOME)",
};

const NOMINAL = {
  T_center: 416.2, T_fuel_surface: 313.9,
  T_clad_inner: 215.7, T_clad_outer: 204.8, T_coolant: 195.0,
  R_fuel: 0.012467, R_gap: 0.011976, R_clad: 0.001333, R_film: 0.001197, R_total: 0.026972,
  safetyMargin: 2423.8, k_fuel: 6.383, k_gap: 0.2675, k_clad: 16.414,
};

const MAXIMUM = {
  T_center: 593.7, T_fuel_surface: 416.3,
  T_clad_inner: 233.6, T_clad_outer: 213.3, T_coolant: 195.0,
  R_fuel: 0.011619, R_gap: 0.011976, R_clad: 0.001333, R_film: 0.001197, R_total: 0.026124,
  safetyMargin: 2246.3, k_fuel: 6.849, k_gap: 0.2675, k_clad: 16.414,
};

const RADIAL_NOMINAL = [
  [0.000, 416.2, "Yakıt merkezi"], [1.014, 409.8, "Yakıt"],
  [2.029, 390.6, "Yakıt"], [3.043, 358.7, "Yakıt"],
  [4.058, 313.9, "Yakıt yüzeyi"], [4.091, 274.7, "Gap"],
  [4.140, 215.7, "Clad iç yüzey"], [4.750, 204.8, "Clad dış yüzey"],
  [5.250, 195.0, "Soğutucu"],
];

const RADIAL_MAXIMUM = [
  [0.000, 593.7, "Yakıt merkezi"], [1.014, 582.6, "Yakıt"],
  [2.029, 549.3, "Yakıt"], [3.043, 493.9, "Yakıt"],
  [4.058, 416.4, "Yakıt yüzeyi"], [4.091, 343.2, "Gap"],
  [4.140, 233.6, "Clad iç yüzey"], [4.750, 213.3, "Clad dış yüzey"],
  [5.250, 195.0, "Soğutucu"],
];

// ─── Yardımcı Fonksiyonlar ────────────────────────────────────────────────────

function heading1(text) {
  return new Paragraph({
    text, heading: HeadingLevel.HEADING_1,
    spacing: { before: 400, after: 200 },
  });
}

function heading2(text) {
  return new Paragraph({
    text, heading: HeadingLevel.HEADING_2,
    spacing: { before: 300, after: 150 },
  });
}

function heading3(text) {
  return new Paragraph({
    text, heading: HeadingLevel.HEADING_3,
    spacing: { before: 200, after: 100 },
  });
}

function para(text, bold = false, color = "000000") {
  return new Paragraph({
    children: [new TextRun({ text, bold, color, size: 22 })],
    spacing: { after: 120 },
  });
}

function formulaPara(text) {
  return new Paragraph({
    children: [new TextRun({ text, font: "Courier New", size: 20, color: "1a1a2e" })],
    spacing: { before: 80, after: 80 },
    indent: { left: 720 },
    shading: { type: ShadingType.SOLID, fill: "F4F4F8" },
  });
}

function emptyLine() {
  return new Paragraph({ text: "", spacing: { after: 80 } });
}

function makeTableHeader(cells) {
  return new TableRow({
    children: cells.map(text =>
      new TableCell({
        children: [new Paragraph({
          children: [new TextRun({ text, bold: true, color: "FFFFFF", size: 20 })],
          alignment: AlignmentType.CENTER,
        })],
        shading: { type: ShadingType.SOLID, fill: "1F3864" },
        margins: { top: 80, bottom: 80, left: 120, right: 120 },
      })
    ),
    tableHeader: true,
  });
}

function makeTableRow(cells, shade = false) {
  return new TableRow({
    children: cells.map((text, i) =>
      new TableCell({
        children: [new Paragraph({
          children: [new TextRun({ text: String(text), size: 20, bold: i === 0 })],
          alignment: i === 0 ? AlignmentType.LEFT : AlignmentType.CENTER,
        })],
        shading: shade ? { type: ShadingType.SOLID, fill: "EEF2FF" } : undefined,
        margins: { top: 60, bottom: 60, left: 120, right: 120 },
      })
    ),
  });
}

function simpleTable(headers, rows) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      makeTableHeader(headers),
      ...rows.map((r, i) => makeTableRow(r, i % 2 === 0)),
    ],
  });
}

// ─── DOCX Dokümanı ───────────────────────────────────────────────────────────

const doc = new Document({
  styles: {
    default: {
      document: { run: { font: "Calibri", size: 22 } },
    },
  },
  sections: [{
    properties: { page: { margin: { top: 1080, bottom: 1080, left: 1260, right: 1260 } } },
    children: [

      // ── Kapak ──────────────────────────────────────────────────────────────
      new Paragraph({
        children: [new TextRun({ text: "NPM-77", bold: true, size: 72, color: "1F3864" })],
        alignment: AlignmentType.CENTER, spacing: { before: 1200, after: 200 },
      }),
      new Paragraph({
        children: [new TextRun({ text: "Yakıt Merkez Sıcaklığı Termal Analiz Raporu", bold: true, size: 36, color: "2E4482" })],
        alignment: AlignmentType.CENTER, spacing: { after: 400 },
      }),
      new Paragraph({
        children: [new TextRun({ text: "NuScale Power Module 77 — Radyal Termal Analiz", size: 24, color: "555555" })],
        alignment: AlignmentType.CENTER, spacing: { after: 800 },
      }),

      simpleTable(
        ["Parametre", "Değer"],
        [
          ["Proje", "Teknofest 2026 — Nükleer Enstrümantasyon ve Kontrol Sistemleri"],
          ["Kategori", "SCADA Yazılımı ve İnsan Makine Arayüzü (HMI)"],
          ["Yöntem", "Katmanlı Silindirik Termal Direnç Modeli"],
          ["Standart", "IAEA-TECDOC-1534 (2007)"],
          ["Analiz Tarihi", "6 Temmuz 2026"],
          ["Durum", "Kararlı Hal (Steady-State)"],
        ]
      ),

      // ── 1. Giriş ──────────────────────────────────────────────────────────
      emptyLine(),
      heading1("1. Giriş"),
      para(
        "Bu rapor, NuScale Power Module 77 (NPM-77) reaktörüne ait yakıt pin geometrisi için " +
        "steady-state (kararlı hal) termal analizini içermektedir. Analiz, katmanlı silindirik " +
        "termal direnç yöntemi kullanılarak gerçekleştirilmiş; yakıt merkez sıcaklığı (T_center), " +
        "yüzey sıcaklıkları ve UO₂ erime noktasına güvenlik marjları hesaplanmıştır."
      ),
      para(
        "Elde edilen sonuçlar Next.js tabanlı SCADA/HMI yazılımına entegre edilmiş, " +
        "gerçek zamanlı izleme ve parametrik analiz imkânı sağlanmıştır."
      ),

      // ── 2. Metodoloji ─────────────────────────────────────────────────────
      heading1("2. Metodoloji"),
      heading2("2.1 Termal Direnç Modeli"),
      para(
        "Yakıt pininin radyal yönde silindirik simetriye sahip olduğu varsayılarak aşağıdaki " +
        "termal devre modeli uygulanmıştır:"
      ),
      formulaPara("T_center → [R_fuel] → T_fuel_surf → [R_gap] → T_clad_in → [R_clad] → T_clad_out → [R_film] → T_coolant"),
      emptyLine(),
      para("Genel denklem:", true),
      formulaPara("T_center = T_coolant + q' × (R_fuel + R_gap + R_clad + R_film)"),
      emptyLine(),
      para("Direnç bileşenlerinin formülleri:", true),
      simpleTable(
        ["Bileşen", "Formül", "Açıklama"],
        [
          ["Yakıt (R_fuel)", "R = 1 / (4π × k̄_fuel)", "Silindirik ısı üretimi"],
          ["Gap (R_gap)", "R = ln(r_go/r_gi) / (2π × k_gap)", "Logaritmik direnç"],
          ["Clad (R_clad)", "R = ln(r_co/r_ci) / (2π × k_clad)", "Logaritmik direnç"],
          ["Film (R_film)", "R = 1 / (2π × r_co × h)", "Konveksiyon direnci"],
        ]
      ),

      emptyLine(),
      heading2("2.2 Isıl İletkenlik Korelasyonları"),
      heading3("UO₂ Yakıt — IAEA-TECDOC-1534"),
      formulaPara("k(T) = 1 / (A + B·T) + C·T³   [W/m·K]"),
      formulaPara("A = 0.0452 m·K/W,  B = 2.46×10⁻⁴ m/W,  C = 5.47×10⁻⁹ W/m·K⁴"),
      formulaPara("Geçerli aralık: 300 K – 2800 K"),

      heading3("M5 Clad (Zr-1%Nb) — FRAMATOME/NRC"),
      formulaPara("k(T) = 12.767 - 5.4348×10⁻⁴·T + 8.9818×10⁻⁶·T²   [W/m·K]"),

      heading3("Helyum Gap Gazı — NIST"),
      formulaPara("k(T) = 2.682×10⁻³ · T^0.7076   [W/m·K]"),

      emptyLine(),
      heading2("2.3 İteratif Çözüm Yöntemi"),
      para("UO₂'nin ısıl iletkenliği sıcaklığa bağlı olduğundan merkez sıcaklığı iteratif hesaplanmıştır:"),
      para("1. T_center için başlangıç tahmini yap"),
      para("2. k̄(T_surface, T_center) integrali hesapla"),
      para("3. Yeni T_center = T_surface + q' / (4π × k̄) hesapla"),
      para("4. |ΔT| < 0.1°C olana kadar tekrarla (tipik: 8–12 iterasyon)"),

      // ── 3. Giriş Parametreleri ────────────────────────────────────────────
      heading1("3. Giriş Parametreleri (FSAR Kaynaklı)"),
      heading2("3.1 Geometri"),
      simpleTable(
        ["Parametre", "Değer", "Birim"],
        [
          ["Yakıt pellet dış çapı", GEO.fuelPelletDiameter_mm.toFixed(3), "mm"],
          ["Clad iç çapı", GEO.cladInnerDiameter_mm.toFixed(3), "mm"],
          ["Clad dış çapı", GEO.cladOuterDiameter_mm.toFixed(3), "mm"],
          ["Gap kalınlığı", GEO.gapThickness_mm.toFixed(4), "mm"],
          ["Clad kalınlığı", GEO.cladThickness_mm.toFixed(3), "mm"],
          ["Aktif yakıt yüksekliği", GEO.activeFuelLength_mm.toFixed(0), "mm"],
        ]
      ),

      emptyLine(),
      heading2("3.2 Güç ve Soğutucu Parametreleri"),
      simpleTable(
        ["Parametre", "Nominal", "Maksimum", "Birim"],
        [
          ["Lineer ısı üretim hızı (q')", "8.20", "15.26", "kW/m"],
          ["Soğutucu giriş sıcaklığı", "195.0", "195.0", "°C"],
          ["Sistem basıncı", "12.76", "12.76", "MPa"],
          ["Film ısı transfer katsayısı (h)", "28,000", "28,000", "W/m²·K"],
        ]
      ),

      emptyLine(),
      heading2("3.3 Malzeme Özellikleri"),
      simpleTable(
        ["Malzeme", "Kullanım Yeri", "k (tipik, W/m·K)"],
        [
          ["UO₂ (sintered, max %4.95 U-235)", "Yakıt pellet", "~6.4 (300°C'de)"],
          ["M5 (Zr-1%Nb, FRAMATOME)", "Clad", "~16.4"],
          ["Helyum", "Gap gazı", "~0.267"],
        ]
      ),

      // ── 4. Analiz Sonuçları ───────────────────────────────────────────────
      heading1("4. Analiz Sonuçları"),
      heading2("4.1 Sıcaklık Dağılımı"),
      simpleTable(
        ["Konum", "Nominal (°C)", "Maksimum (°C)"],
        [
          ["Yakıt Merkezi (T_center)", "416.2", "593.7"],
          ["Yakıt Yüzeyi (T_fuel_surface)", "313.9", "416.3"],
          ["Clad İç Yüzey (T_clad_inner)", "215.7", "233.6"],
          ["Clad Dış Yüzey (T_clad_outer)", "204.8", "213.3"],
          ["Soğutucu (T_coolant)", "195.0", "195.0"],
        ]
      ),

      emptyLine(),
      heading2("4.2 Termal Direnç Dağılımı — Nominal Durum (q' = 8.20 kW/m)"),
      simpleTable(
        ["Bileşen", "R (m·K/W)", "Oran (%)", "Açıklama"],
        [
          ["R_fuel (UO₂)", "0.012467", "46.2", "Baskın direnç"],
          ["R_gap (He)", "0.011976", "44.4", "Kritik bölge"],
          ["R_clad (M5)", "0.001333", "4.9", "Küçük direnç"],
          ["R_film (konv.)", "0.001197", "4.4", "Küçük direnç"],
          ["R_total", "0.026972", "100", ""],
        ]
      ),

      emptyLine(),
      heading2("4.3 Termal Direnç Dağılımı — Maksimum Durum (q' = 15.26 kW/m)"),
      simpleTable(
        ["Bileşen", "R (m·K/W)", "Oran (%)", "Açıklama"],
        [
          ["R_fuel (UO₂)", "0.011619", "44.5", "Baskın direnç"],
          ["R_gap (He)", "0.011976", "45.8", "Kritik bölge"],
          ["R_clad (M5)", "0.001333", "5.1", "Küçük direnç"],
          ["R_film (konv.)", "0.001197", "4.6", "Küçük direnç"],
          ["R_total", "0.026124", "100", ""],
        ]
      ),

      emptyLine(),
      heading2("4.4 Güvenlik Marjları"),
      simpleTable(
        ["Parametre", "Nominal", "Maksimum", "Birim"],
        [
          ["UO₂ erime sıcaklığı", "2840", "2840", "°C"],
          ["T_center (hesaplanan)", "416.2", "593.7", "°C"],
          ["Erime noktasına marj", "2423.8", "2246.3", "°C"],
          ["Marj / Erime (%)", "85.3%", "79.1%", "—"],
        ]
      ),
      emptyLine(),
      para(
        "Her iki çalışma koşulunda da yakıt merkez sıcaklığı, UO₂ erime sıcaklığının " +
        "%15'inden fazla güvenlik marjı ile altında kalmaktadır.",
        true
      ),

      emptyLine(),
      heading2("4.5 Ortalama Isıl İletkenlik Değerleri"),
      simpleTable(
        ["Malzeme", "Nominal (W/m·K)", "Maksimum (W/m·K)"],
        [
          ["k̄_fuel (UO₂, iteratif)", "6.383", "6.849"],
          ["k_gap (He)", "0.2675", "0.2675"],
          ["k_clad (M5)", "16.414", "16.414"],
        ]
      ),

      // ── 5. Radyal Profil Tabloları ────────────────────────────────────────
      heading1("5. Radyal Sıcaklık Profili — Seçilmiş Veri Noktaları"),
      heading2("5.1 Nominal Durum (q' = 8.20 kW/m)"),
      simpleTable(
        ["r (mm)", "T (°C)", "Bölge"],
        RADIAL_NOMINAL.map(([r, t, b]) => [r.toFixed(3), t.toFixed(1), b])
      ),

      emptyLine(),
      heading2("5.2 Maksimum Durum (q' = 15.26 kW/m)"),
      simpleTable(
        ["r (mm)", "T (°C)", "Bölge"],
        RADIAL_MAXIMUM.map(([r, t, b]) => [r.toFixed(3), t.toFixed(1), b])
      ),

      // ── 6. SCADA/HMI Entegrasyonu ─────────────────────────────────────────
      heading1("6. SCADA/HMI Yazılım Entegrasyonu"),
      heading2("6.1 Sistem Mimarisi"),
      formulaPara("FSAR Parametreleri"),
      formulaPara("       ↓"),
      formulaPara("lib/physics/npm77Geometry.ts      ← Geometri sabitleri"),
      formulaPara("lib/physics/thermalConductivity.ts ← k(T) korelasyonları"),
      formulaPara("lib/physics/fuelTempModel.ts       ← Hesaplama motoru"),
      formulaPara("       ↓"),
      formulaPara("app/api/fuel-temp/route.ts         ← REST API endpoint"),
      formulaPara("       ↓"),
      formulaPara("app/page.tsx                       ← HMI Dashboard"),

      emptyLine(),
      heading2("6.2 HMI Özellikleri"),
      simpleTable(
        ["Özellik", "Açıklama"],
        [
          ["Mod Seçici", "Nominal / Maksimum güç koşulu geçişi"],
          ["Sıcaklık Kartları", "T_center, T_fuel_surface, T_clad_inner, T_clad_outer, T_coolant"],
          ["Radyal Profil Grafiği", "İnteraktif T(r) grafiği — Recharts"],
          ["Güvenlik Marjı", "UO₂ erime noktasına mesafe çubuğu"],
          ["Termal Direnç", "R bileşenleri dağılım grafiği"],
          ["Özel Hesap Paneli", "Kullanıcı tanımlı q' ve T_coolant ile anlık hesap"],
          ["API Endpoint", "GET /api/fuel-temp — JSON formatında sonuç"],
        ]
      ),

      // ── 7. Sonuçların Değerlendirmesi ──────────────────────────────────────
      heading1("7. Sonuçların Değerlendirmesi"),
      heading2("7.1 Normal İşletim (Nominal)"),
      para(
        "Nominal koşullarda (q' = 8.20 kW/m) yakıt merkez sıcaklığı 416.2°C olarak hesaplanmıştır. " +
        "Bu değer UO₂ erime sıcaklığının (2840°C) %14.7'si kadardır ve güvenlik marjı 2423.8°C'dir. " +
        "Elde edilen değer, tipik PWR yakıt pin analiz literatür değerleriyle (300–600°C arası) uyumludur."
      ),

      heading2("7.2 Maksimum Güç Koşulu"),
      para(
        "Maksimum koşullarda (q' = 15.26 kW/m) yakıt merkez sıcaklığı 593.7°C olarak hesaplanmıştır. " +
        "Bu değer UO₂ erime sıcaklığının %20.9'u kadardır. Güvenlik marjı 2246.3°C olup " +
        "yakıt bütünlüğü tamamen korunmaktadır."
      ),

      heading2("7.3 Kritik Gözlem: Gap Direnci"),
      para(
        "Termal direnç analizinde, He gap bölgesi toplam direncin yaklaşık %44–46'sını " +
        "oluşturmaktadır. Bu durum, yakıt-clad arasındaki ısı transferinin en kritik bölge " +
        "olduğunu göstermekte ve gap kondüktansının (HGC) tasarım açısından önemini vurgulamaktadır."
      ),

      // ── 8. Referanslar ────────────────────────────────────────────────────
      heading1("8. Referanslar"),
      para(
        "[1] IAEA-TECDOC-1534, \"Thermophysical Properties Database of Materials for Light Water " +
        "Reactors and Heavy Water Reactors\", Vienna, 2007."
      ),
      para(
        "[2] Incropera, F.P. & DeWitt, D.P., \"Fundamentals of Heat and Mass Transfer\", " +
        "7th Ed., Wiley, 2011."
      ),
      para(
        "[3] NuScale Power, \"NuScale Standard Plant Design Certification Application, " +
        "Chapter 4: Reactor\", NRC Docket No. 52-048."
      ),
      para(
        "[4] NUREG/CR-6994, \"MATPRO: A Library of Materials Properties for Light-Water-Reactor " +
        "Accident Analysis\", INL, 2010."
      ),
      para(
        "[5] FRAMATOME, \"M5® Alloy Cladding — Material Properties\", Technical Report."
      ),

      emptyLine(),
      new Paragraph({
        children: [
          new TextRun({
            text: "Bu rapor Teknofest 2026 Nükleer Enstrümantasyon ve Kontrol Sistemleri kategorisi " +
              "FDR belgesi için hazırlanmıştır.",
            italics: true, size: 18, color: "666666",
          })
        ],
        alignment: AlignmentType.CENTER,
        spacing: { before: 400 },
      }),
    ],
  }],
});

// ─── DOCX Kaydet ─────────────────────────────────────────────────────────────
const outputPath = "NPM77_Yakit_Termal_Analiz_Raporu.docx";
Packer.toBuffer(doc).then((buffer) => {
  writeFileSync(outputPath, buffer);
  console.log(`✅ Rapor oluşturuldu: ${outputPath}`);
  console.log(`📁 Konum: C:/Users/mahmu/Desktop/npm77-hmi/${outputPath}`);
}).catch((err) => {
  console.error("❌ Hata:", err.message);
});
