/**
 * SVG → PNG dönüştürücü + DOCX'e ekleyici
 * Çalıştır: node scripts/embedContourInDocx.mjs
 */

import sharp from "sharp";
import { readFileSync, writeFileSync } from "fs";
import {
  Document, Packer, Paragraph, ImageRun, TextRun,
  HeadingLevel, AlignmentType,
} from "docx";

// SVG → PNG buffer
const svgBuffer = readFileSync("NPM77_Termal_Contour.svg");

const pngBuffer = await sharp(svgBuffer)
  .resize(1800, 1200)
  .png()
  .toBuffer();

// PNG'yi kaydet (referans için)
writeFileSync("NPM77_Termal_Contour.png", pngBuffer);
console.log("✅ NPM77_Termal_Contour.png oluşturuldu.");

// DOCX'e görseli göm
const doc = new Document({
  styles: { default: { document: { run: { font: "Calibri", size: 22 } } } },
  sections: [{
    properties: { page: { margin: { top: 1080, bottom: 1080, left: 1260, right: 1260 } } },
    children: [
      new Paragraph({
        children: [new TextRun({ text: "NPM-77 Yakıt Pini — Termal Contour Görseli", bold: true, size: 36, color: "1F3864" })],
        heading: HeadingLevel.HEADING_1,
        alignment: AlignmentType.CENTER,
        spacing: { before: 400, after: 300 },
      }),

      new Paragraph({
        children: [new TextRun({ text: "Şekil 1: NPM-77 Yakıt Pini Radyal Sıcaklık Dağılımı — Jet Renk Haritası", size: 20, italics: true, color: "444444" })],
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
      }),

      new Paragraph({
        children: [
          new ImageRun({
            data: pngBuffer,
            transformation: { width: 620, height: 413 },
            type: "png",
          }),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
      }),

      new Paragraph({
        children: [new TextRun({
          text: "Şekil 1 Açıklaması: Yukarıdaki görsel, NPM-77 yakıt pini kesitinin radyal sıcaklık dağılımını " +
            "göstermektedir. Renk haritası Jet (mavi→kırmızı) skalasında 195°C (soğuk-mavi) ile 593.7°C " +
            "(sıcak-kırmızı) arasında normalize edilmiştir. Sol-sağ simetri axisymmetric modeli yansıtmaktadır. " +
            "Dikey kesik çizgiler bölge sınırlarını (UO₂ / Gap / Clad) göstermektedir.",
          size: 20, color: "444444",
        })],
        spacing: { after: 300 },
      }),

      // Parametre tablosu
      new Paragraph({
        children: [new TextRun({ text: "Görselde Kullanılan Parametreler:", bold: true, size: 22 })],
        spacing: { after: 120 },
      }),
      new Paragraph({ children: [new TextRun({ text: "  • Analiz tipi: Steady-State Termal, Axisymmetric", size: 20 })], spacing: { after: 80 } }),
      new Paragraph({ children: [new TextRun({ text: "  • Lineer güç: q' = 15.26 kW/m (maksimum durum)", size: 20 })], spacing: { after: 80 } }),
      new Paragraph({ children: [new TextRun({ text: "  • Soğutucu sıcaklığı: T_coolant = 195°C", size: 20 })], spacing: { after: 80 } }),
      new Paragraph({ children: [new TextRun({ text: "  • Film katsayısı: h = 28,000 W/m²·K", size: 20 })], spacing: { after: 80 } }),
      new Paragraph({ children: [new TextRun({ text: "  • Yakıt: UO₂ (IAEA-TECDOC-1534 k(T) korelasyonu)", size: 20 })], spacing: { after: 80 } }),
      new Paragraph({ children: [new TextRun({ text: "  • Clad: M5 (Zr-1%Nb, FRAMATOME)", size: 20 })], spacing: { after: 80 } }),
      new Paragraph({ children: [new TextRun({ text: "  • Gap: Helyum", size: 20 })], spacing: { after: 300 } }),

      // Sonuç tablosu
      new Paragraph({
        children: [new TextRun({ text: "Görselden Okunan Kritik Sıcaklıklar:", bold: true, size: 22 })],
        spacing: { after: 120 },
      }),
      new Paragraph({ children: [new TextRun({ text: "  • T_center  (r = 0 mm)      = 593.7°C  [Kırmızı merkez]", size: 20, font: "Courier New" })], spacing: { after: 80 } }),
      new Paragraph({ children: [new TextRun({ text: "  • T_fuel_surface (r = 4.058 mm) = 416.3°C  [Turuncu-sarı]", size: 20, font: "Courier New" })], spacing: { after: 80 } }),
      new Paragraph({ children: [new TextRun({ text: "  • T_clad_inner   (r = 4.140 mm) = 233.6°C  [Mavi-yeşil]", size: 20, font: "Courier New" })], spacing: { after: 80 } }),
      new Paragraph({ children: [new TextRun({ text: "  • T_clad_outer   (r = 4.750 mm) = 213.3°C  [Mavi]", size: 20, font: "Courier New" })], spacing: { after: 80 } }),
      new Paragraph({ children: [new TextRun({ text: "  • T_coolant      (soğutucu)      = 195.0°C  [Koyu mavi]", size: 20, font: "Courier New" })], spacing: { after: 300 } }),

      new Paragraph({
        children: [new TextRun({
          text: "Teknofest 2026 — Nükleer Enstrümantasyon ve Kontrol Sistemleri — FDR Raporu",
          italics: true, size: 18, color: "888888",
        })],
        alignment: AlignmentType.CENTER,
        spacing: { before: 400 },
      }),
    ],
  }],
});

Packer.toBuffer(doc).then(buf => {
  writeFileSync("NPM77_Termal_Contour_Raporu.docx", buf);
  console.log("✅ NPM77_Termal_Contour_Raporu.docx oluşturuldu.");
  console.log("📁 C:/Users/mahmu/Desktop/npm77-hmi/NPM77_Termal_Contour_Raporu.docx");
}).catch(e => console.error("❌", e.message));
