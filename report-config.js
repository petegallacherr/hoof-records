// Clinic-specific report settings. IT: add approved profiles here, then choose activeProfile.
// Use local RGB JPEG logos and their actual pixel dimensions. All profile logos are cached offline.
// This file is also loaded by the service worker (no DOM or window references).
globalThis.HOOF_RECORDS_REPORT_CONFIG = Object.freeze({
  release: "2.5.12",
  activeProfile: "vetlife",
  profiles: Object.freeze({
    vetlife: Object.freeze({
      clinicName: "Vetlife Animal Health Partners",
      logoPath: "./vetlife-logo.jpg",
      logoWidth: 295,
      logoHeight: 128,
      title: "Hoof Trimming Report",
      subtitle: "Session findings and treatment record",
      letterheadLine: "" // Optional short clinic address / phone / website line.
    })
  })
});
