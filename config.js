// Hoof Records 2.5.4 release configuration.
// IT can review medicine defaults and storage identifiers here without searching app.js.
window.HOOF_RECORDS_CONFIG = Object.freeze({
  appVersion: "2.5.4",
  dataSchemaVersion: 1,

  storageKeys: Object.freeze({
    records: "hoofRecordsV2Records",
    sessions: "hoofRecordsV2Sessions",
    active: "hoofRecordsV2ActiveSession",
    schema: "hoofRecordsDataSchemaVersion"
  }),

  photoDb: Object.freeze({
    name: "hoofRecordsPhotos",
    version: 1,
    store: "photos"
  }),

  photos: Object.freeze({
    maxPerCow: 3,
    maxLongSide: 1800,
    jpegQuality: 0.86
  }),

  brand: Object.freeze({
    fontStylesheetUrl: "https://fonts.googleapis.com/css2?family=Archivo:wght@400..900&family=Archivo+Narrow:wght@700&family=IBM+Plex+Mono:wght@400;700&display=swap",
    logoUrl: "./vetlife-logo.jpg",
    logoWidth: 295,
    logoHeight: 128,
    charcoal: "#3b3e40",
    slate: "#404650",
    cream: "#f2ede0",
    tan: "#c99e72",
    label: "#bcaa9b",
    button: "#bcd09d",
    lightBrown: "#c99e72",
    darkBrown: "#3b3e40"
  }),

  medicines: Object.freeze({
    nsaid: Object.freeze({
      "Metacam": Object.freeze({
        milk: Object.freeze({ value: 84, unit: "hours" }),
        meat: Object.freeze({ value: 10, unit: "days" })
      }),
      "Key 10%": Object.freeze({
        milk: Object.freeze({ value: 0, unit: "hours" }),
        meat: Object.freeze({ value: 4, unit: "days" })
      })
    }),
    antibiotic: Object.freeze({
      "Intracillin 300": Object.freeze({
        milk: Object.freeze({ value: 96, unit: "hours" }),
        meat: Object.freeze({ value: 10, unit: "days" })
      }),
      "Depocillin": Object.freeze({
        milk: Object.freeze({ value: 108, unit: "hours" }),
        meat: Object.freeze({ value: 10, unit: "days" })
      })
    })
  })
});
