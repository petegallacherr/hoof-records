const CONFIG = window.HOOF_RECORDS_CONFIG;
if (!CONFIG) throw new Error("Hoof Records configuration did not load.");

const APP_VERSION = CONFIG.appVersion;
const DATA_SCHEMA_VERSION = CONFIG.dataSchemaVersion;
const APPROVED_DEPLOYMENT = CONFIG.deployment.approvedBases.some(base => {
  const approved = new URL(base);
  return window.location.origin === approved.origin &&
    [approved.pathname, approved.pathname + "index.html"].includes(window.location.pathname);
});
const KEYS = CONFIG.storageKeys;
const PHOTO_DB_NAME = CONFIG.photoDb.name;
const PHOTO_DB_VERSION = CONFIG.photoDb.version;
const PHOTO_STORE = CONFIG.photoDb.store;
const MAX_PHOTOS_PER_COW = CONFIG.photos.maxPerCow;
const MAX_PHOTO_LONG_SIDE = CONFIG.photos.maxLongSide;
const PHOTO_JPEG_QUALITY = CONFIG.photos.jpegQuality;

const state = {
  severity: "",
  foot: [],
  activeFoot: "",
  defaultTreatments: [],
  hoofDetails: {},
  lesion: "",
  treatment: [],
  outcome: [],
  pendingPhotos: [],
  activeSession: null,
  lastSavedRecord: null
};

const byId = id => document.getElementById(id);

async function tryLockPortraitOrientation() {
  try {
    if (screen.orientation && typeof screen.orientation.lock === "function") {
      await screen.orientation.lock("portrait");
    }
  } catch (error) {
    // Normal browser tabs may reject orientation locking.
    // The landscape rotate-device screen remains the fallback.
  }
}

window.addEventListener("load", tryLockPortraitOrientation);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) tryLockPortraitOrientation();
});

function loadJSON(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function allRecords() {
  return loadJSON(KEYS.records, []);
}

function allSessions() {
  return loadJSON(KEYS.sessions, []);
}

function migrateRecordToSchema1(record) {
  const migrated = { ...record };

  migrated.foot = (Array.isArray(migrated.foot) ? migrated.foot : (migrated.foot ? [migrated.foot] : []))
    .map(normalizeFootCode)
    .filter(Boolean);

  migrated.treatment = Array.isArray(migrated.treatment)
    ? migrated.treatment
    : (migrated.treatment ? [migrated.treatment] : []);

  migrated.outcome = Array.isArray(migrated.outcome)
    ? migrated.outcome
    : (migrated.outcome ? [migrated.outcome] : []);

  migrated.photoIds = Array.isArray(migrated.photoIds) ? migrated.photoIds : [];

  if (Array.isArray(migrated.hoofDetails)) {
    migrated.hoofDetails = migrated.hoofDetails.map(detail => ({
      ...detail,
      foot: normalizeFootCode(detail.foot),
      treatment: Array.isArray(detail.treatment)
        ? detail.treatment
        : (detail.treatment ? [detail.treatment] : [])
    }));
  }

  return migrated;
}

function runDataMigrations() {
  const storedVersion = Number(localStorage.getItem(KEYS.schema) || 0);

  if (storedVersion > DATA_SCHEMA_VERSION) {
    console.warn(
      `Stored Hoof Records schema ${storedVersion} is newer than this app supports (${DATA_SCHEMA_VERSION}).`
    );
    return;
  }

  if (storedVersion < 1) {
    const records = allRecords().map(migrateRecordToSchema1);
    const sessions = allSessions();
    saveJSON(KEYS.records, records);
    saveJSON(KEYS.sessions, sessions);
  }

  localStorage.setItem(KEYS.schema, String(DATA_SCHEMA_VERSION));
}

let photoDbPromise = null;
let activePhotoModalRecordId = "";
let activePhotoModalUrls = [];
let activePhotoFiles = [];
let photoModalLoadToken = 0;
let photoProcessing = false;
let pendingPhotoGeneration = 0;
let sessionPhotosId = "";
let sessionPhotosReturn = "historyScreen";
let sessionPhotosReturnScroll = 0;

function openPhotoDb() {
  if (!("indexedDB" in window)) {
    return Promise.reject(new Error("IndexedDB is not available on this device."));
  }
  if (photoDbPromise) return photoDbPromise;

  photoDbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(PHOTO_DB_NAME, PHOTO_DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PHOTO_STORE)) {
        const store = db.createObjectStore(PHOTO_STORE, { keyPath: "id" });
        store.createIndex("recordId", "recordId", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      photoDbPromise = null; // allow a later retry after a temporary storage failure
      reject(request.error || new Error("Photo storage could not be opened."));
    };
  });

  return photoDbPromise;
}

async function saveStoredPhoto(photo) {
  const db = await openPhotoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTO_STORE, "readwrite");
    tx.objectStore(PHOTO_STORE).put(photo);
    tx.oncomplete = () => resolve(photo.id);
    tx.onerror = () => reject(tx.error || new Error("Photo could not be saved."));
    tx.onabort = () => reject(tx.error || new Error("Photo save was cancelled."));
  });
}

async function getStoredPhoto(photoId) {
  if (!photoId) return null;
  const db = await openPhotoDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(PHOTO_STORE, "readonly").objectStore(PHOTO_STORE).get(photoId);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error("Photo could not be loaded."));
  });
}

async function getStoredPhotos(photoIds) {
  const ids = Array.isArray(photoIds) ? photoIds.filter(Boolean) : [];
  if (!ids.length) return [];
  const results = await Promise.all(ids.map(id =>
    getStoredPhoto(id).catch(error => {
      console.warn("Photo could not be loaded", id, error);
      return null;
    })
  ));
  return results.filter(Boolean);
}

async function deleteStoredPhotos(photoIds) {
  const ids = Array.isArray(photoIds) ? photoIds.filter(Boolean) : [];
  if (!ids.length) return;

  const db = await openPhotoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTO_STORE, "readwrite");
    const store = tx.objectStore(PHOTO_STORE);
    ids.forEach(id => store.delete(id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Photos could not be deleted."));
    tx.onabort = () => reject(tx.error || new Error("Photo deletion was cancelled."));
  });
}

async function clearStoredPhotos() {
  const db = await openPhotoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTO_STORE, "readwrite");
    tx.objectStore(PHOTO_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Photo storage could not be cleared."));
  });
}

async function getAllStoredPhotos() {
  const db = await openPhotoDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(PHOTO_STORE, "readonly").objectStore(PHOTO_STORE).getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error || new Error("Stored photos could not be read."));
  });
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error("Photo could not be prepared for backup."));
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl) {
  const response = await fetch(dataUrl);
  return response.blob();
}

function formatBytes(bytes) {
  const value = Number(bytes || 0);
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  return `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

async function renderStorageStatus() {
  const status = byId("storageStatus");
  if (!status) return;

  const recordCount = allRecords().length;
  let photoCountStored = 0;
  try {
    photoCountStored = (await getAllStoredPhotos()).length;
  } catch (error) {
    console.warn("Photo count could not be read.", error);
  }

  let estimateText = "";
  if (navigator.storage && typeof navigator.storage.estimate === "function") {
    try {
      const estimate = await navigator.storage.estimate();
      estimateText = estimate.quota
        ? ` · ${formatBytes(estimate.usage)} used of approximately ${formatBytes(estimate.quota)} available`
        : ` · ${formatBytes(estimate.usage)} used`;
    } catch (error) {
      console.warn("Browser storage estimate unavailable.", error);
    }
  }

  status.textContent = `${recordCount} animal record${recordCount === 1 ? "" : "s"} · ${photoCountStored} stored photo${photoCountStored === 1 ? "" : "s"}${estimateText}`;
}

// Full backups are encrypted locally; no passwords or keys are stored or transmitted.
const BACKUP_KDF_ROUNDS = 600000;
const BACKUP_CONTEXT = "hoof-records-encrypted-backup-v1";
function bytesToBase64(bytes) {
  const chunks = [];
  for (let i = 0; i < bytes.length; i += 16384) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 16384)));
  return btoa(chunks.join(""));
}
function base64ToBytes(value) {
  if (typeof value !== "string") throw new Error("Invalid backup encoding");
  const raw = atob(value);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}
async function deriveBackupKey(password, salt) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2", salt, iterations:BACKUP_KDF_ROUNDS, hash:"SHA-256"}, material, {name:"AES-GCM", length:256}, false, ["encrypt", "decrypt"]);
}
async function encryptBackup(payload, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveBackupKey(password, salt);
  const encrypted = await crypto.subtle.encrypt({name:"AES-GCM", iv, additionalData:new TextEncoder().encode(BACKUP_CONTEXT)}, key, new TextEncoder().encode(JSON.stringify(payload)));
  return {kind:"hoof-records-encrypted-backup", version:1, kdf:"PBKDF2-SHA256", iterations:BACKUP_KDF_ROUNDS, cipher:"AES-256-GCM", salt:bytesToBase64(salt), iv:bytesToBase64(iv), ciphertext:bytesToBase64(new Uint8Array(encrypted))};
}
async function decryptBackup(envelope, password) {
  if (envelope.version !== 1 || envelope.kdf !== "PBKDF2-SHA256" || envelope.iterations !== BACKUP_KDF_ROUNDS || envelope.cipher !== "AES-256-GCM") throw new Error("Unsupported backup format");
  const salt = base64ToBytes(envelope.salt), iv = base64ToBytes(envelope.iv), ciphertext = base64ToBytes(envelope.ciphertext);
  if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 16) throw new Error("Invalid backup envelope");
  const key = await deriveBackupKey(password, salt);
  const plain = await crypto.subtle.decrypt({name:"AES-GCM", iv, additionalData:new TextEncoder().encode(BACKUP_CONTEXT)}, key, ciphertext);
  return JSON.parse(new TextDecoder().decode(plain));
}
function requestBackupPassword(creating) {
  const dialog = byId("backupPasswordDialog"), form = byId("backupPasswordForm");
  const first = byId("backupPassword"), second = byId("backupPasswordConfirm"), error = byId("backupPasswordError");
  if (!window.isSecureContext || !globalThis.crypto?.subtle || typeof dialog.showModal !== "function") {
    alert("Encrypted backups require a supported browser and secure HTTPS connection. No data was changed.");
    return Promise.resolve(null);
  }
  byId("backupPasswordTitle").textContent = creating ? "Create encrypted backup" : "Unlock encrypted backup";
  byId("backupPasswordHelp").textContent = creating ? "Use a unique passphrase of at least 12 characters. Store it in an approved password manager; there is no recovery key." : "Enter the password used when this backup was created.";
  byId("backupPasswordConfirmWrap").classList.toggle("hidden", !creating);
  first.value = second.value = error.textContent = "";
  return new Promise(resolve => {
    let answer = null;
    const submit = event => {
      event.preventDefault();
      if (creating && (first.value.length < 12 || first.value !== second.value)) {
        error.textContent = "Use at least 12 characters and make sure both passwords match.";
        return;
      }
      if (!first.value) return;
      answer = first.value;
      dialog.close();
    };
    const cancel = () => dialog.close();
    const close = () => {
      form.removeEventListener("submit", submit);
      byId("backupPasswordCancel").removeEventListener("click", cancel);
      first.value = second.value = error.textContent = "";
      resolve(answer);
    };
    form.addEventListener("submit", submit);
    byId("backupPasswordCancel").addEventListener("click", cancel);
    dialog.addEventListener("close", close, {once:true});
    dialog.showModal();
  });
}

async function backupAllDeviceData() {
  const button = byId("backupAllDataBtn");
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = "Preparing backup…";

  try {
    const password = await requestBackupPassword(true);
    if (password === null) return;
    const storedPhotos = await getAllStoredPhotos();
    const photos = [];

    for (const photo of storedPhotos) {
      photos.push({
        id: photo.id,
        recordId: photo.recordId,
        createdAt: photo.createdAt || "",
        type: photo.blob?.type || "image/jpeg",
        dataUrl: await blobToDataUrl(photo.blob)
      });
    }

    const payload = {
      kind: "hoof-records-backup",
      backupVersion: 1,
      appVersion: APP_VERSION,
      schemaVersion: DATA_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      records: allRecords(),
      sessions: allSessions(),
      activeSession: loadJSON(KEYS.active, null),
      photos
    };

    const envelope = await encryptBackup(payload, password);
    const blob = new Blob([JSON.stringify(envelope)], { type: "application/json" });
    const date = localDateKey();
    downloadBlob(blob, `hoof-records-encrypted-backup-${date}.json`);
    showToast("Encrypted device backup downloaded");
  } catch (error) {
    console.error(error);
    alert("The full backup could not be created. No data was changed.");
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

async function restoreDeviceBackup(file) {
  if (!file) return;

  let payload;
  try {
    payload = JSON.parse(await file.text());
  } catch (error) {
    alert("That file is not a valid Hoof Records backup.");
    return;
  }

  if (payload?.kind === "hoof-records-encrypted-backup") {
    const password = await requestBackupPassword(false);
    if (password === null) return;
    try { payload = await decryptBackup(payload, password); }
    catch (error) { alert("Incorrect password, damaged backup or unsupported encryption format. No data was changed."); return; }
  }

  if (
    !payload ||
    payload.kind !== "hoof-records-backup" ||
    !Array.isArray(payload.records) ||
    !Array.isArray(payload.sessions) ||
    !Array.isArray(payload.photos)
  ) {
    alert("That file is not a complete Hoof Records backup.");
    return;
  }

  const backupSchema = Number(payload.schemaVersion || 1);
  if (backupSchema > DATA_SCHEMA_VERSION) {
    alert(`This backup uses data schema ${backupSchema}, which is newer than this release supports (${DATA_SCHEMA_VERSION}).`);
    return;
  }

  const confirmed = confirm(
    `Restore this backup?\n\nIt contains ${payload.records.length} animal record${payload.records.length === 1 ? "" : "s"} and ${payload.photos.length} photo${payload.photos.length === 1 ? "" : "s"}.\n\nCurrent Hoof Records data on this browser will be replaced.`
  );
  if (!confirmed) return;

  const restoreButton = byId("restoreBackupBtn");
  const originalText = restoreButton.textContent;
  restoreButton.disabled = true;
  restoreButton.textContent = "Restoring…";

  try {
    saveJSON(KEYS.records, payload.records);
    saveJSON(KEYS.sessions, payload.sessions);

    if (payload.activeSession) {
      saveJSON(KEYS.active, payload.activeSession);
    } else {
      localStorage.removeItem(KEYS.active);
    }

    localStorage.setItem(KEYS.schema, String(backupSchema));

    await clearStoredPhotos();
    for (const photo of payload.photos) {
      if (!photo.id || !photo.recordId || !photo.dataUrl) continue;
      await saveStoredPhoto({
        id: photo.id,
        recordId: photo.recordId,
        blob: await dataUrlToBlob(photo.dataUrl),
        createdAt: photo.createdAt || new Date().toISOString()
      });
    }

    runDataMigrations();
    alert("Backup restored successfully. Hoof Records will now reload.");
    window.location.reload();
  } catch (error) {
    console.error(error);
    alert("The backup could not be fully restored. Please keep the backup file and contact IT before recording more data.");
  } finally {
    restoreButton.disabled = false;
    restoreButton.textContent = originalText;
  }
}

function photoCount(record) {
  return Array.isArray(record?.photoIds) ? record.photoIds.length : 0;
}

function photoReferenceText(record) {
  const count = photoCount(record);
  return count ? `Photo reference available (${count})` : "—";
}

function setPhotoProcessing(value) {
  photoProcessing = value;
  byId("takePhotoBtn").disabled = value;
  byId("choosePhotoBtn").disabled = value;
  const status = byId("photoProcessingStatus");
  status.classList.toggle("hidden", !value);
  status.textContent = value ? "Preparing photo — wait before saving the animal…" : "";
}

function clearPendingPhotos() {
  pendingPhotoGeneration++;
  setPhotoProcessing(false);
  state.pendingPhotos.forEach(photo => {
    if (photo.previewUrl) URL.revokeObjectURL(photo.previewUrl);
  });
  state.pendingPhotos = [];
  renderPendingPhotos();
  const takeInput = byId("takePhotoInput");
  const chooseInput = byId("choosePhotoInput");
  if (takeInput) takeInput.value = "";
  if (chooseInput) chooseInput.value = "";
}

function renderPendingPhotos() {
  const grid = byId("pendingPhotoGrid");
  if (!grid) return;

  grid.innerHTML = "";
  if (!state.pendingPhotos.length) {
    grid.innerHTML = '<div class="photo-empty">No photos added.</div>';
    return;
  }

  state.pendingPhotos.forEach((photo, index) => {
    const item = document.createElement("div");
    item.className = "pending-photo-item";

    const image = document.createElement("img");
    image.src = photo.previewUrl;
    image.alt = `Cow photo ${index + 1}`;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "pending-photo-remove";
    remove.dataset.removePendingPhoto = photo.tempId;
    remove.setAttribute("aria-label", `Remove photo ${index + 1}`);
    remove.textContent = "×";

    const preview = document.createElement("button");
    preview.type = "button";
    preview.className = "pending-photo-preview";
    preview.dataset.previewPendingPhoto = photo.tempId;
    preview.setAttribute("aria-label", `Enlarge photo ${index + 1}`);
    preview.appendChild(image);
    item.appendChild(preview);
    item.appendChild(remove);
    grid.appendChild(item);
  });
}

async function resizePhotoFile(file) {
  if (!file || !String(file.type || "").startsWith("image/")) {
    throw new Error("Only image files can be added.");
  }

  const sourceUrl = URL.createObjectURL(file);

  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("That image could not be read."));
      img.src = sourceUrl;
    });

    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    const longSide = Math.max(width, height);
    const scale = longSide > MAX_PHOTO_LONG_SIDE
      ? MAX_PHOTO_LONG_SIDE / longSide
      : 1;

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Photo processing is unavailable.");

    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

    return await new Promise((resolve, reject) => {
      canvas.toBlob(
        blob => blob ? resolve(blob) : reject(new Error("Photo could not be resized.")),
        "image/jpeg",
        PHOTO_JPEG_QUALITY
      );
    });
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

async function addPhotoFiles(fileList) {
  const files = Array.from(fileList || []).filter(file =>
    String(file.type || "").startsWith("image/")
  );
  if (!files.length) return;

  const remaining = MAX_PHOTOS_PER_COW - state.pendingPhotos.length;
  if (remaining <= 0) {
    showToast(`Maximum ${MAX_PHOTOS_PER_COW} photos per animal.`, true);
    return;
  }

  if (photoProcessing) { showToast("Wait for the current photos to finish processing.", true); return; }
  const selected = files.slice(0, remaining);
  if (files.length > remaining) {
    showToast(`Only ${remaining} more photo${remaining === 1 ? "" : "s"} can be added.`, true);
  }

  const generation = pendingPhotoGeneration;
  setPhotoProcessing(true);
  try {
    for (const file of selected) {
      try {
        const blob = await resizePhotoFile(file);
        if (generation !== pendingPhotoGeneration) return; // entry cleared while processing
        state.pendingPhotos.push({
          tempId: `pending-photo-${Date.now()}-${Math.random().toString(16).slice(2)}`,
          blob,
          previewUrl: URL.createObjectURL(blob),
          createdAt: new Date().toISOString()
        });
        renderPendingPhotos();
      } catch (error) {
        if (generation !== pendingPhotoGeneration) return;
        console.error(error);
        showToast("One photo could not be added.", true);
      }
    }
  } finally {
    if (generation === pendingPhotoGeneration) setPhotoProcessing(false);
  }
}

function vetReferenceSummary(record) {
  const lines = [
    `${record.farm || "Farm"}${record.mob ? " · " + record.mob : ""}`,
    `Animal ${record.cow} · Severity ${record.severity || "-"}`,
    `Recorded: ${record.date || "Not recorded"}${record.time ? " · " + record.time : ""}`,
    hoofDetailsText(record) || record.lesion || "Lesion not recorded",
    `Treatment: ${treatmentLabel(record.treatment) || "-"}`,
    `Outcome: ${outcomeText(record) || "-"}`
  ];
  if (record.notes) lines.push(`Notes: ${record.notes}`);
  return lines.join("\n");
}

function closePhotoModal() {
  photoModalLoadToken++;
  activePhotoModalUrls.forEach(url => URL.revokeObjectURL(url));
  activePhotoModalUrls = [];
  activePhotoFiles = [];
  activePhotoModalRecordId = "";
  byId("photoModalShareBtn").disabled = true;
  byId("photoModalEmailBtn").disabled = true;
  if (byId("photoModal").open) byId("photoModal").close();
  byId("photoModalGrid").replaceChildren();
}

function showPhotoDialog() {
  if (!byId("photoModal").open) byId("photoModal").showModal();
  byId("photoModal").querySelector(".photo-modal-card").scrollTop = 0;
}

function safeFilePart(value) {
  return String(value || "")
    .trim()
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase() || "record";
}

function vetPhotoFile(record, photo, index) {
  const farm = safeFilePart(record.farm || "farm").slice(0, 48);
  const cow = safeFilePart(record.cow || "cow").slice(0, 40);
  const date = safeFilePart(record.date || "date-not-recorded");
  const type = photo.blob.type || "image/jpeg";
  const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : type === "image/gif" ? "gif" : "jpg";
  return new File([photo.blob], `vet-reference-${farm}-animal-${cow}-${date}-${index + 1}.${ext}`, { type });
}

function appendPhotoPreview(blob, label, file) {
  const item = document.createElement("figure");
  item.className = "modal-photo-item";
  const url = URL.createObjectURL(blob);
  activePhotoModalUrls.push(url);
  const image = document.createElement("img");
  image.src = url;
  image.alt = label;
  image.addEventListener("error", () => {
    item.classList.add("photo-unreadable");
    image.alt = `${label} — image could not be displayed`;
  });
  const caption = document.createElement("figcaption");
  caption.textContent = label;
  item.append(image, caption);
  if (file) {
    const download = document.createElement("button");
    download.type = "button";
    download.className = "secondary-button photo-download";
    download.textContent = "Download photo";
    download.setAttribute("aria-label", `Download ${label}`);
    download.addEventListener("click", () => downloadBlob(file, file.name));
    item.append(download);
  }
  byId("photoModalGrid").append(item);
}

function openPendingPhoto(tempId) {
  const index = state.pendingPhotos.findIndex(photo => photo.tempId === tempId);
  if (index < 0) return;
  closePhotoModal();
  byId("photoModalTitle").textContent = "Photo preview";
  byId("photoModalSummary").textContent = "Unsaved animal photo";
  byId("photoModalDetails").textContent = "";
  byId("photoShareStatus").textContent = "Save this animal first to keep and share its photos.";
  byId("photoModalShareBtn").hidden = true;
  byId("photoModalEmailBtn").hidden = true;
  appendPhotoPreview(state.pendingPhotos[index].blob, `Photo ${index + 1}`);
  showPhotoDialog();
}

async function openPhotoModal(recordId) {
  const record = allRecords().find(item => item.id === recordId);
  if (!record || !photoCount(record)) {
    showToast("No photos are stored for this animal.", true);
    return;
  }

  closePhotoModal();
  const token = photoModalLoadToken;
  activePhotoModalRecordId = record.id;
  byId("photoModalTitle").textContent = `Animal ${record.cow} photos`;
  byId("photoModalSummary").textContent = [record.farm || "Farm", record.mob, record.date, record.time].filter(Boolean).join(" · ");
  byId("photoModalDetails").textContent = vetReferenceSummary(record).split("\n").slice(1).filter(line => !line.startsWith("Recorded: ")).join("\n");
  byId("photoShareStatus").textContent = "Loading saved photos…";
  byId("photoModalShareBtn").hidden = false;
  byId("photoModalEmailBtn").hidden = false;
  byId("photoModalShareBtn").textContent = "Share with Vet";
  showPhotoDialog();

  const photos = await getStoredPhotos(record.photoIds);
  if (token !== photoModalLoadToken || !byId("photoModal").open) return;
  const usable = photos.filter(photo => photo.blob instanceof Blob && photo.blob.size > 0);
  if (!usable.length) {
    byId("photoShareStatus").textContent = "The references exist, but the photo files could not be loaded from this device. Close and retry. If still unavailable, check the original device or a backup.";
    return;
  }

  // Stage the files before the user taps Share; Web Share requires a fresh user gesture.
  // Associate each filename with the original index, including when an image is missing.
  for (const photo of usable) {
    const index = record.photoIds.indexOf(photo.id);
    const file = vetPhotoFile(record, photo, index >= 0 ? index : activePhotoFiles.length);
    activePhotoFiles.push(file);
    appendPhotoPreview(photo.blob, `Photo ${index >= 0 ? index + 1 : activePhotoFiles.length}`, file);
  }
  byId("photoModalShareBtn").disabled = false;
  byId("photoModalEmailBtn").disabled = false;
  byId("photoShareStatus").textContent = (usable.length < photoCount(record)
    ? `Only ${usable.length} of ${photoCount(record)} saved photos are available. `
    : "") + "Share with Vet opens your device share menu. You can also download the photos individually and attach them to a vet email draft.";
}

async function shareVetReference() {
  const record = allRecords().find(item => item.id === activePhotoModalRecordId);
  const files = activePhotoFiles.slice();
  if (!record || !files.length) return;
  const status = byId("photoShareStatus");
  const token = photoModalLoadToken;
  const shareData = {
    title: `Vet reference - Animal ${record.cow}`,
    text: vetReferenceSummary(record),
    files
  };
  try {
    if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      // No asynchronous file reading before navigator.share().
      await navigator.share(shareData);
      if (token === photoModalLoadToken) status.textContent = "Share menu completed. Check your chosen app to confirm the photos and animal details were sent.";
      return;
    }
  } catch (error) {
    if (error?.name === "AbortError") return;
    console.warn("Vet photo sharing unavailable.", error);
  }
  if (token === photoModalLoadToken) status.textContent = "Direct photo sharing is unavailable here. Download the photos individually above, then open the vet email draft and attach them from Downloads.";
}

function openVetPhotoEmail() {
  const record = allRecords().find(item => item.id === activePhotoModalRecordId);
  if (!record || !activePhotoFiles.length) return;
  const subject = `Vet reference - ${record.farm || "Farm"} - Animal ${record.cow}`;
  const body = ["Hi,", "", "Please see the animal details below:", "", vetReferenceSummary(record), "",
    "Please attach the downloaded reference photo(s) before sending.", "", "Regards"].join("\n");
  byId("photoShareStatus").textContent = "Select your vet in the email app and attach the downloaded photos before sending.";
  openOutlookEmail(subject, body);
}

function renderSessionPhotos() {
  const session = allSessions().find(item => item.id === sessionPhotosId);
  const records = recordsForSession(sessionPhotosId).filter(record => photoCount(record));
  const query = byId("sessionPhotosSearch").value.trim().toLowerCase();
  const root = byId("sessionPhotoAnimals");
  root.replaceChildren();
  byId("sessionPhotosTitle").textContent = session?.farm || "Animal photos";
  const date = session?.startDateTime ? new Date(session.startDateTime).toLocaleDateString() : "";
  byId("sessionPhotosMeta").textContent = [session?.mob, date, `${records.length} animal(s) with photo references`].filter(Boolean).join(" · ");
  const visible = records.filter(record => String(record.cow).toLowerCase().includes(query));
  if (!visible.length) {
    const empty = document.createElement("p");
    empty.className = "photo-empty";
    empty.textContent = query ? "No matching animals with photos." : "No saved photo references in this session.";
    root.append(empty);
    return;
  }
  for (const record of visible) {
    const card = document.createElement("article");
    card.className = "session-photo-animal";
    const title = document.createElement("h3");
    title.textContent = `Animal ${record.cow}`;
    const detail = document.createElement("p");
    detail.textContent = [record.date, record.time, record.severity ? `Score ${record.severity}` : "", hoofDetailsText(record) || record.lesion].filter(Boolean).join(" · ");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary-button";
    button.textContent = `View ${photoCount(record)} photo${photoCount(record) === 1 ? "" : "s"} / Share with Vet`;
    button.addEventListener("click", () => openPhotoModal(record.id));
    card.append(title, detail, button);
    root.append(card);
  }
}

// Browse a saved session without setting the active-session pointer or reopening it.
function openSessionPhotos(sessionId, returnScreen) {
  if (!sessionId) return;
  sessionPhotosId = sessionId;
  sessionPhotosReturn = returnScreen;
  sessionPhotosReturnScroll = window.scrollY;
  byId("sessionPhotosSearch").value = "";
  showScreen("sessionPhotosScreen");
  renderSessionPhotos();
  window.scrollTo(0, 0);
}

function showScreen(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  byId(id).classList.add("active");

  document.querySelectorAll("[data-nav]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.nav === id);
  });

  const inSession = !!state.activeSession;
  byId("bottomNav").classList.toggle("hidden", !inSession || id === "recordScreen" || id === "followupScreen" || id === "sessionPhotosScreen");
  byId("finishSessionBtn").classList.toggle("hidden", !inSession || id !== "recordScreen");

  if (id === "summaryScreen") renderSummary();
  if (id === "historyScreen") renderHistory();
  document.dispatchEvent(new Event("hoof-screen-change"));
}

function setSingleChoice(groupName, value) {
  state[groupName] = value;
  document.querySelectorAll(`[data-group="${groupName}"] button`).forEach(btn => {
    btn.classList.toggle("selected", btn.dataset.value === value);
  });
}

function setMultiChoice(groupName, values) {
  state[groupName] = [...values];
  document.querySelectorAll(`[data-group="${groupName}"] button`).forEach(btn => {
    btn.classList.toggle("selected", values.includes(btn.dataset.value));
  });
  if (groupName === "outcome") window.HoofFollowup.onOutcomes(values);
}

document.querySelectorAll("[data-group]").forEach(group => {
  const name = group.dataset.group;
  const multiple = group.dataset.multiple === "true";

  if (["foot", "lesion", "treatment"].includes(name)) return;

  group.querySelectorAll("button").forEach(button => {
    button.addEventListener("click", () => {
      const value = button.dataset.value;

      if (multiple) {
        const next = state[name].includes(value)
          ? state[name].filter(item => item !== value)
          : [...state[name], value];
        setMultiChoice(name, next);
        if (name === "treatment") updateMedicinePanels();
      } else {
        const previous=state[name];
        setSingleChoice(name, value);

        if (name === "severity") {
          state.defaultTreatments = ["3", "4", "5"].includes(value)
            ? ["Block", "NSAID"]
            : [];

          if (!state.defaultTreatments.length) {
            Object.values(state.hoofDetails).forEach(d=>dropAuto(d,["Block","NSAID"]));
          }
          const d=state.hoofDetails[state.activeFoot];
          if(d && Number(value)>=3 && Number(previous)<3){
            applyScore(d);
            if(d.auto?.includes("Block"))showToast("Review Block and NSAID on "+hoofName(state.activeFoot));
          }
          setMultiChoice("treatment",d?.treatment||[]);
          renderHoofAssignments();updateMedicinePanels();
        }
      }
    });
  });
});


function updateMedicinePanels() {
  const activeTreatments = uniqueValues([...assignedTreatmentArray(), ...state.treatment]);
  const nsaid = activeTreatments.includes("NSAID");
  const antibiotic = activeTreatments.includes("Antibiotic");
  const nerveBlock = activeTreatments.includes("Nerve");
  byId("nsaidDetails").classList.toggle("hidden", !nsaid);
  byId("antibioticDetails").classList.toggle("hidden", !antibiotic);
  byId("localAnaestheticDetails").classList.toggle("hidden", !nerveBlock);
}

function chosenDrug(prefix) {
  const selected = byId(prefix + "Drug").value;
  return selected === "Other" ? byId(prefix + "OtherDrug").value.trim() : selected;
}

function clearMedicine(prefix) {
  byId(prefix + "Drug").value = "";
  byId(prefix + "OtherDrug").value = "";
  byId(prefix + "OtherDrug").classList.add("hidden");
  byId(prefix + "MilkWhp").value = "";
  byId(prefix + "MeatWhp").value = "";
  byId(prefix + "MilkUnit").value = "hours";
  byId(prefix + "MeatUnit").value = "days";
}

function medicineText(r) {
  const bits = [];
  if (r.nsaidDrug) {
    bits.push(`${r.nsaidDrug}${r.nsaidDoseMl ? ` ${r.nsaidDoseMl} mL` : ""}`);
  }
  if (r.antibioticDrug) {
    bits.push(`${r.antibioticDrug}${r.antibioticDoseMl ? ` ${r.antibioticDoseMl} mL` : ""}`);
  }
  if (r.localAnaestheticDoseMl) {
    bits.push(`Local anaesthetic ${r.localAnaestheticDoseMl} mL`);
  }
  return bits.join(" + ");
}

function outcomeArray(record) {
  return Array.isArray(record.outcome)
    ? record.outcome
    : (record.outcome ? [record.outcome] : []);
}

function outcomeText(record) {
  return outcomeArray(record).join(" + ");
}

function normalizeFootCode(foot) {
  if (foot === "LH") return "LR";
  if (foot === "RH") return "RR";
  return foot || "";
}

function footArray(record) {
  const feet = Array.isArray(record.foot)
    ? record.foot
    : (record.foot ? [record.foot] : []);
  return feet.map(normalizeFootCode).filter(Boolean);
}

function footText(record) {
  return footArray(record).join(" + ");
}

function uniqueValues(values) {
  return [...new Set((values || []).filter(Boolean))];
}

function localDateKey(date = new Date()) {
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
}

const clawNames = ["Medial (inside)", "Lateral (outside)", "Both claws", "Interdigital"];
const descriptorsByLesion = {
  "White line": ["Separation","Abscess","Foreign body","Underrun sole","Tracking to coronary band","Chronic / recurring"],
  "Sole ulcer": ["Typical site","Underrun sole","Exposed corium","Granulation tissue","Chronic / recurring"],
  "Toe ulcer": ["Underrun toe","Toe necrosis","Exposed corium","Chronic / recurring"]
};
function findingNames(d){
 if(!Array.isArray(d.items))return d.lesion?[d.lesion]:[];
 return uniqueValues([...d.items.map(r=>r.lesion),...(d.stone?["Stone between claws"]:[])]);
}
function findingLines(d){
 const groups=new Map();
 for(const r of d.items||[]){
   const key=[r.claw,r.lesion,...(r.descriptors||[])].filter(Boolean).join(" · ");
   if(!groups.has(key))groups.set(key,[]);
   if(r.area)groups.get(key).push(r.area);
 }
 const lines=Array.from(groups,([label,areas])=>label+(areas.length?" ("+areas.join(", ")+")":""));
 if(d.stone)lines.push("Stone between claws");
 return lines.length?lines:[[d.claw,d.lesion||"No lesion",...(d.descriptors||[])].filter(Boolean).join(", ")];
}
function extraFields(d) {
 if(!Array.isArray(d?.items))return {claw:d?.claw||"",descriptors:d?.descriptors||[]};
 return {items:d.items.map(r=>({...r,descriptors:[...(r.descriptors||[])]})),stone:!!d.stone,sound:!!d.sound,
 claw:uniqueValues(d.items.map(r=>r.claw)).join(" + "),descriptors:uniqueValues(d.items.flatMap(r=>r.descriptors||[]))};
}
function addAuto(d,t){
 if(d.treatment.includes(t))return false;
 d.treatment=d.treatment.filter(x=>x!=="No");d.treatment.push(t);
 (d.auto??=[]).push(t);return true;
}
function dropAuto(d,types){
 // Keep an entered drug on the form for explicit review if its trigger changes.
 const removed=(d.auto||[]).filter(t=>{
   if(!types.includes(t))return false;
   const prefix=({NSAID:"nsaid",Antibiotic:"antibiotic"})[t];
   if(prefix&&(chosenDrug(prefix)||byId(prefix+"DoseMl").value)){
     showToast("Review "+t+" before saving. Medicine details have been entered.",true);
     return false;
   }
   return true;
 });
 d.treatment=d.treatment.filter(t=>!removed.includes(t));
 d.auto=(d.auto||[]).filter(t=>!removed.includes(t));
}
function applyScore(d){
 if(!d.lesion||d.sound)return;
 for(const t of state.defaultTreatments)addAuto(d,t);
}
const hoofMapUI=(()=>{
const $=id=>document.getElementById(id), feet=['Front left','Front right','Rear left','Rear right'],M='Medial',L='Lateral',I='Interdigital',W='White line',U='Sole ulcer',A='Sole abscess',B='Bruising',D='Digital dermatitis',F='Footrot',C='Hoof wall crack',X='White line breakout',H='Interdigital hyperplasia';
const lesions=[W,U,A,B,'Toe ulcer',D,F,H,C,X,'Overgrown','Laminitis','Other'];
const key=[[W,'#9dd5cd','1'],[U,'#b7c9ef','2'],[A,'#e6d19c','3'],[B,'linear-gradient(135deg,#b7c9ef 50%,#e6d19c 50%)','B'],[D,'#eeaea2','DD'],[F,'#d8bee9','FR']];
const zones=[['Heel end',0,'M21 81C34 20 89 1 130 24Q158 39 155 99Q99 62 51 93Z',91,52],
['Outer quarter',0,'M21 81L51 93Q74 132 52 162L35 183Q1 134 21 81Z',34,128],
['Outer edge',0,'M35 183L52 162Q80 209 120 250L99 271Q56 225 35 183Z',74,219],
['Toe edge',0,'M99 271L120 250Q156 290 150 232L146 207L170 202L179 294Q181 328 149 311Q126 299 99 271Z',148,292],
['Central sole',1,'M51 93Q99 62 155 99L162 151Q132 200 111 199Q87 198 52 162Q74 132 51 93Z',110,133],
['Forward sole',2,'M52 162Q87 198 111 199Q132 200 162 151L170 202L146 207L150 232Q156 290 120 250Q80 209 52 162Z',128,220]];
let manual=false,swap=false;
function active(){
 const d=ensureActiveHoofDetail();
 if(!d.items)d.items=[];
 return d;
}
function commit(){
 const d=active();
 if(d.items.length||d.stone)d.sound=false;
 const had=d.lesion;
 const names=findingNames(d);
 d.lesion=names.join(" + ");
 if(d.sound)d.lesion="No lesion found";
 if(d.stone&&!d.items.length)d.lesion="Stone between claws";
 if(!d.sound && d.lesion && (!had||had==="No lesion found"))applyScore(d);
 if(d.lesion && !d.sound && had==="No lesion found")d.treatment=d.treatment.filter(t=>t!=="No");
 if(!d.lesion||d.sound)dropAuto(d,["Block","NSAID"]);
 if(names.includes(F)&&!d.wasFootrot){
   if(addAuto(d,"Antibiotic"))showToast("Antibiotic added for Footrot");
 }else if(!names.includes(F))dropAuto(d,["Antibiotic"]);
 d.wasFootrot=names.includes(F);
 setMultiChoice("treatment",d.treatment);
 renderHoofAssignments();updateMedicinePanels();
}
function pick(id,lesion,claw,area){
 const items=active().items, i=items.findIndex(r=>r.id===id);
 if(i>=0)items.splice(i,1);else items.push({id,lesion,claw,area});
 commit()
}
function bruise(c){
 const s=active(), ids=[c+4,c+5];
 const free=ids.filter(id=>!s.items.some(r=>r.id===id));
 if(free.length)free.forEach(id=>s.items.push({id,claw:c,area:zones[Number(id.slice(-1))][0],lesion:B}));
 else s.items=s.items.filter(r=>!ids.includes(r.id)||r.lesion!==B);
 commit()
}
function btn(text,fn,on){let b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;b.setAttribute('aria-pressed',!!on);return b}
function paint(b,on){b.setAttribute('aria-pressed',!!on)}
function render(){
 const foot=["LF","RF","LR","RR"].indexOf(state.activeFoot);
 $("hoofMap").hidden=foot<0;if(foot<0)return;
 $("mapFoot").textContent=hoofName(state.activeFoot)+" · "+(manual?"Manual entry":"Sole view");
 const s=active(),items=s.items,last=items.at(-1),sides=(foot%2===0)!==swap?[L,M]:[M,L];
 paint($("sound"),!!s.sound);
 $("sound").hidden=!!(items.length||s.stone);
 $("change").hidden=!last;
 $("mapStatus").textContent=last?[last.claw,last.lesion,last.area].filter(Boolean).join(" · "):s.stone?"Stone between claws":s.sound?"No lesion found":"Tap affected areas. Tap again to clear.";
 $('change').disabled=!last;
 $('change').replaceChildren(new Option(last?'Change selected lesion…':'Tap the map or use Buttons',''),...lesions.map(n=>new Option(n,n)));
 $('areas').replaceChildren(...items.map(r=>{
  const row=document.createElement('div');
  const edit=btn([r.claw,r.area,r.lesion].filter(Boolean).join(' · '),()=>{
    items.splice(items.indexOf(r),1);items.push(r);commit();$('change').focus()
  },last===r);
  const remove=btn('×',()=>pick(r.id),false);remove.setAttribute('aria-label','Remove '+edit.textContent);
  row.append(edit,remove);return row
 }));
 $('stone').checked=!!s.stone;
 $('visual').hidden=manual;$('manual').hidden=!manual;paint($('buttons'),manual);paint($('diagram'),!manual);
 $('labels').innerHTML=sides.map(c=>'<span>'+c+(c===M?' · inside':' · outside')+'</span>').join('');
 let svg='',actions=[];
 function draw(id,d,x,y,k,c,area,mirror=false){
 const [name,color,num]=key[k],selected=items.find(r=>r.id===id),on=!!selected;
 actions.push(()=>pick(id,name,c,area));
 svg+='<path role="button" tabindex="0" aria-pressed="'+on+'" aria-label="'+[c,area,name].filter(Boolean).join(', ')+'" class="zone '+(selected?.lesion===B?'bruised':'')+'" fill="'+color+'" transform="'+(mirror?'translate(368 0) scale(-1 1)':'translate(0 0)')+'" d="'+d+'"/><text class="mark '+(on?'picked':'')+'" x="'+(mirror?368-x:x)+'" y="'+(y+4)+'">'+(on?(selected.lesion===B?'B':'✓'):num)+'</text>'
 }
 sides.forEach((c,i)=>zones.forEach(([a,k,d,x,y],j)=>draw(c+j,d,x,y,k,c,a,!!i)));
 draw('dd','M184 6L206 44H162Z',184,31,4,'','Between heels');
 draw('fr','M184 58a21 21 0 1 0 .01 0Z',184,79,5,I,'Between claws');
 $('map').innerHTML=svg;
 $('map').querySelectorAll('path').forEach((p,i)=>{p.onclick=actions[i];p.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();actions[i]()}}});
 $('bruise').replaceChildren(...sides.map(c=>{
  const sole=items.filter(r=>r.id===c+4||r.id===c+5),n=sole.filter(r=>r.lesion===B).length;
  const button=btn(c+' bruise',()=>bruise(c),n>0);
  button.disabled=sole.length===2&&!n;return button
 }));
 for(const id of ['crack','band'])paint($(id),items.some(r=>r.id===id));
 $('claws').replaceChildren(...[M,L,'Both',I].map(c=>btn(c,()=>{s.manualClaw=s.manualClaw===c?'':c;render()},c===s.manualClaw)));
 $('list').replaceChildren(...lesions.map(n=>{
  const c=s.manualClaw||([F,H].includes(n)?I:'');
  const id='manual-'+c+'-'+n;
  return btn(n,()=>pick(id,n,c,''),items.some(r=>r.id===id))
 }));
}
$('key').innerHTML=key.map(([n,col,num])=>'<div style="display:flex;align-items:center;gap:10px;padding:6px 0"><i style="background:'+col+'">'+num+'</i>'+n+'</div>').join('');
$('stone').onchange=e=>{active().stone=e.target.checked;commit()};
$('change').onchange=e=>{const items=active().items,r=items.at(-1),n=e.target.value;
 if(r&&n){if(r.lesion!==n)r.descriptors=[];r.lesion=n;if(r.id.startsWith('manual-')){
 r.id='manual-'+r.claw+'-'+n;active().items=items.filter(a=>a===r||a.id!==r.id)
 }}commit()};
$('flip').onclick=()=>{swap=!swap;render()};
$("sound").onclick=()=>{const d=active();d.sound=!d.sound;commit()};
$('buttons').onclick=()=>{manual=true;render()};$('diagram').onclick=()=>{manual=false;render()};
$('crack').onclick=()=>pick('crack',C,'','Inside view');$('band').onclick=()=>pick('band',X,'','Above coronary band');
return {render,commit};
})();
function renderExtras() {
  const panel=byId("lesionExtras"), d=state.hoofDetails[state.activeFoot]?.items?.at(-1);
  if (!d?.lesion || panel.dataset.foot !== state.activeFoot) panel.open=false;
  panel.dataset.foot=state.activeFoot;
  panel.classList.toggle("hidden", !d?.lesion);
  if (!d?.lesion) return;
  const options=descriptorsByLesion[d.lesion] || [];
  const claws=["White line","Sole ulcer","Toe ulcer","Bruising"].includes(d.lesion) ? clawNames.slice(0,3) : clawNames;
  byId("clawChoices").hidden=byId("clawLabel").hidden=/^(Medial|Lateral)\d$/.test(d.id);
  panel.classList.toggle("hidden",byId("clawChoices").hidden&&!options.length);
  const selected=d.descriptors || [];
  byId("extrasCount").textContent=[d.claw, selected.length ? "+"+selected.length : ""].filter(Boolean).join(" ") || "Optional";
  byId("clawLabel").textContent=hoofName(state.activeFoot)+" · "+d.lesion+" · Tap again to deselect";
  byId("descriptorLabel").classList.toggle("hidden", !options.length);
  function draw(id,values,chosen) {
    const group=byId(id);
    if (group.dataset.options !== JSON.stringify(values)) {
      group.dataset.options=JSON.stringify(values);
      group.replaceChildren(...values.map(value=>{
        const b=document.createElement("button");
        b.type="button"; b.textContent=value;
        b.onclick=()=>{
          const current=state.hoofDetails[state.activeFoot]?.items?.at(-1);
          if(!current?.lesion) return;
          if(id==="clawChoices"){
            const claw=value.startsWith("Medial")?"Medial":value.startsWith("Lateral")?"Lateral":value==="Both claws"?"Both":value;
            current.claw=current.claw===claw?"":claw;
            if(current.id.startsWith("manual-")){
              current.id="manual-"+current.claw+"-"+current.lesion;
              const d=state.hoofDetails[state.activeFoot];
              d.items=d.items.filter(r=>r===current||r.id!==current.id);
              d.manualClaw=current.claw;
            }
          }
          else {
            const items=current.descriptors || [];
            current.descriptors=items.includes(value)?items.filter(x=>x!==value):[...items,value];
          }
          renderHoofAssignments();
        };
        return b;
      }));
    }
    for (const b of group.children) b.setAttribute("aria-pressed",String(chosen.includes(b.textContent)));
  }
  draw("clawChoices",claws,[({Medial:clawNames[0],Lateral:clawNames[1],Both:clawNames[2]})[d.claw]||d.claw]);
  draw("descriptorChoices",options,selected);
}

function hoofDetailArray(record) {
  if (Array.isArray(record?.hoofDetails)) {
    return record.hoofDetails.filter(detail => detail && detail.foot).map(detail => ({
      ...extraFields(detail),
      foot: normalizeFootCode(detail.foot),
      lesion: detail.lesion || "",
      treatment: [...(detail.treatment || [])]
    }));
  }
  if (record?.hoofDetails && typeof record.hoofDetails === "object") {
    return Object.entries(record.hoofDetails).filter(([foot]) => !!foot).map(([foot, detail]) => ({
      ...extraFields(detail),
      foot: normalizeFootCode(foot),
      lesion: detail?.lesion || "",
      treatment: [...(detail?.treatment || [])]
    }));
  }
  const feet = footArray(record);
  if (feet.length) {
    return feet.map(foot => ({
      foot,
      lesion: record?.lesion || "",
      treatment: [...(record?.treatment || [])]
    }));
  }
  return [];
}

function hoofDetailsText(record) {
  const details = hoofDetailArray(record);
  if (!details.length) return "";
  return details.map(detail => {
    const treatmentText = treatmentLabel(detail.treatment);
    return `${detail.foot}: ${findingLines(detail).join("; ")}${treatmentText ? " · " + treatmentText : ""}`;
  }).join("; ");
}

function assignedTreatmentArray() {
  return uniqueValues(hoofDetailArray(state).flatMap(detail => detail.treatment || []));
}

function renderHoofAssignments() {
  hoofMapUI.render();renderExtras();
  const active=state.hoofDetails[state.activeFoot];
  const ready=!!active?.lesion;
  const grid=document.querySelector('[data-group="treatment"]');
  grid.classList.toggle("hidden",!ready&&!active?.treatment.length);
  byId("treatmentHint").hidden=ready;
  byId("treatmentHeading").textContent=state.activeFoot?"Treatment · "+hoofName(state.activeFoot):"Treatment";
  const preview = byId("hoofAssignmentsPreview");
  if (!preview) return;

  document.querySelectorAll('[data-group="foot"] button').forEach(button => {
    const detail = state.hoofDetails[button.dataset.value];
    const hasDetails = !!detail && (!!detail.lesion || (detail.treatment || []).length > 0);
    button.classList.toggle("has-details", hasDetails);
  });

  byId("activeHoofHeading").textContent = state.activeFoot
    ? `${state.activeFoot} hoof`
    : "Choose a hoof tab";

  const details = hoofDetailArray(state)
    .filter(detail => detail.lesion || (detail.treatment || []).length);
  if (!details.length) {
    preview.className = "hoof-assignments-preview empty";
    preview.textContent = "No hoof details added yet.";
    return;
  }
  preview.className = "hoof-assignments-preview";
  preview.innerHTML = details.map(detail => `
    <div class="hoof-assignment-item">
      <div>
        <strong>${detail.foot}</strong>
        <div>${escapeHtml(findingLines(detail).join("; "))}</div>
        <div class="hoof-assignment-meta">${escapeHtml(treatmentLabel(detail.treatment) || "No treatment selected")}</div>
      </div>
      <button type="button" class="hoof-remove-btn" data-remove-hoof="${detail.foot}" aria-label="Remove ${detail.foot}">×</button>
    </div>
  `).join("");
}

function ensureActiveHoofDetail() {
  if (!state.activeFoot) return null;

  if (!state.hoofDetails[state.activeFoot]) {
    state.hoofDetails[state.activeFoot] = {
      lesion: "",
      items: [], treatment: []
    };
  }

  return state.hoofDetails[state.activeFoot];
}

function selectHoofTab(foot) {
  state.activeFoot = foot;
  state.foot = [foot];

  const detail = ensureActiveHoofDetail();
  setMultiChoice("foot", [foot]);
  setSingleChoice("lesion", detail?.lesion || "");
  setMultiChoice("treatment", detail?.treatment || []);
  byId("activeHoofHeading").textContent = `${foot} hoof`;
  updateMedicinePanels();
  renderHoofAssignments();
}

function clearActiveHoof() {
  if (!state.activeFoot) {
    showToast("Select a hoof tab first.", true);
    return;
  }

  const hoof = state.activeFoot;
  delete state.hoofDetails[hoof];
  setSingleChoice("lesion", "");
  setMultiChoice("treatment", []);
  updateMedicinePanels();
  renderHoofAssignments();
  showToast(`${hoof} cleared`);
}

function makeSessionId() {
  return `session-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Reuse the saved session ID; never copy animal records or follow-up tasks.
function reopenSession(sessionId) {
  if (!APPROVED_DEPLOYMENT) {
    alert("This installation is not approved for reopening sessions. Existing records and reports remain available.");
    return;
  }
  if (byId("saveCowBtn").disabled) { showToast("Wait until the animal has finished saving.", true); return; }
  const sessions = allSessions();
  const index = sessions.findIndex(session => session.id === sessionId);
  if (index < 0) { alert("That saved session could not be found."); return; }
  const saved = sessions[index];
  const active = state.activeSession || loadJSON(KEYS.active, null);
  if (active && !active.finished && active.id !== sessionId) {
    alert("Finish your current session before reopening a different one. Your current records have not been changed.");
    return;
  }
  if (state.activeSession?.id === sessionId && !state.activeSession.finished) {
    showScreen("recordScreen");
    return;
  }
  const count = recordsForSession(sessionId).length;
  const date = saved.startDateTime ? new Date(saved.startDateTime).toLocaleDateString() : "Date not recorded";
  if (!confirm(`${saved.finished ? "Reopen" : "Resume"} ${saved.farm || "this session"} · ${saved.mob || "No mob"} · ${date}?\n\n${count} existing animal record(s) will be retained. New entries will be added to this same session. Previously sent reports will not be updated automatically.`)) return;
  const reopened = { ...saved, finished: false };
  // Retain the last completion timestamp separately; the session is now open.
  if (saved.endDateTime) reopened.lastCompletedAt = saved.endDateTime;
  delete reopened.endDateTime;
  const previousActive = localStorage.getItem(KEYS.active);
  try {
    saveJSON(KEYS.active, reopened);
    saveJSON(KEYS.sessions, sessions.map((session, i) => i === index ? reopened : session));
  } catch (error) {
    try { if (previousActive === null) localStorage.removeItem(KEYS.active); else localStorage.setItem(KEYS.active, previousActive); } catch (rollbackError) { console.error(rollbackError); }
    console.error(error);
    alert("The session could not be reopened. Check device storage and try again. Existing animal records were not changed.");
    return;
  }
  state.activeSession = reopened;
  state.lastSavedRecord = currentSessionRecords().slice(-1)[0] || null;
  clearCowForm(false);
  setAnimalIdMode(/[^0-9]/.test(String(state.lastSavedRecord?.cow ?? "")));
  byId("lastSaved").textContent = state.lastSavedRecord
    ? `Last saved: Animal ${state.lastSavedRecord.cow} · Score ${state.lastSavedRecord.severity} · ${footText(state.lastSavedRecord)}`
    : "No animals saved this session.";
  updateSessionHeader();
  showScreen("recordScreen");
  window.scrollTo(0, 0);
  showToast("Session reopened — existing records retained.");
}

function startSession() {
  if (!APPROVED_DEPLOYMENT) { alert("This installation is not approved for new sessions. Existing data remains available."); return; }
  const farm = byId("farmInput").value.trim();
  const mob = byId("mobInput").value.trim();
  const operator = byId("operatorInput").value.trim();

  if (!farm) {
    alert("Enter the farm name.");
    byId("farmInput").focus();
    return;
  }

  setAnimalIdMode(false);
  state.activeSession = {
    id: makeSessionId(),
    farm,
    mob,
    operator,
    startDateTime: new Date().toISOString(),
    finished: false
  };

  saveJSON(KEYS.active, state.activeSession);

  const sessions = allSessions();
  sessions.push(state.activeSession);
  saveJSON(KEYS.sessions, sessions);

  updateSessionHeader();
  showScreen("recordScreen");
  setTimeout(() => byId("cowNumber").focus(), 200);
}

function updateSessionHeader() {
  if (!state.activeSession) return;
  byId("sessionFarm").textContent = state.activeSession.farm;
  const bits = [
    state.activeSession.mob || "No mob entered",
    state.activeSession.operator || "No operator"
  ];
  byId("sessionMeta").textContent = bits.join(" · ");
  byId("headerSubtitle").textContent = `${state.activeSession.farm}${state.activeSession.mob ? " · " + state.activeSession.mob : ""} · ${APP_VERSION}`;
  refreshSessionStats();
}

function recordsForSession(sessionId) {
  if (!sessionId) return [];
  return allRecords().filter(record => record.sessionId === sessionId);
}

function currentSessionRecords() {
  if (!state.activeSession) return [];
  return recordsForSession(state.activeSession.id);
}

function clearCowForm(focus = true) {
  byId("cowNumber").value = "";
  byId("notes").value = "";
  setSingleChoice("severity", "");
  state.activeFoot = "";
  state.defaultTreatments = [];
  state.hoofDetails = {};
  setMultiChoice("foot", []);
  setSingleChoice("lesion", "");
  setMultiChoice("treatment", []);
  setMultiChoice("outcome", []);
  window.HoofFollowup.resetForm();
  clearMedicine("nsaid");
  clearMedicine("antibiotic");
  byId("nsaidDoseMl").value = "";
  byId("antibioticDoseMl").value = "";
  byId("localAnaestheticDoseMl").value = "";
  clearPendingPhotos();
  updateMedicinePanels();
  renderHoofAssignments();

  if (focus) {
    setTimeout(() => {
      byId("cowNumber").focus();
      byId("cowNumber").click();
    }, 150);
  }
}

function showToast(message, isError = false) {
  const toast = byId("toast");
  toast.textContent = message;
  toast.classList.toggle("error", isError);
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2200);
}

async function saveCow() {
  if (!state.activeSession || state.activeSession.finished || byId("saveCowBtn").disabled) return;
  if (photoProcessing) { showToast("Wait until the photos have finished processing.", true); return; }

  const rawId = byId("cowNumber").value.trim();
  const cow = byId("cowNumber").inputMode === "text" ? formatBirthId(rawId, false) : rawId;
  const hoofDetails = hoofDetailArray(state)
    .filter(detail => detail.lesion || (detail.treatment || []).length);
  const allTreatments = uniqueValues(hoofDetails.flatMap(detail => detail.treatment || []));

  if(hoofDetails.some(d=>!d.lesion)){showToast("Choose a finding or clear the incomplete hoof before saving.",true);return;}
  if (!cow || !state.severity || !hoofDetails.length) {
    showToast("Animal ID, score and at least one completed hoof tab are required.", true);
    return;
  }

  // Keep the identifier as text, including any leading zeros. Only normal tag
  // characters are allowed for new entries (also prevents ID formula injection in CSV).
  if (!/^[A-Za-z0-9]+(?:[ -][A-Za-z0-9]+)*$/.test(cow) || cow.length > 40) {
    showToast("Use letters, numbers, single spaces or hyphens in the animal ID (up to 40 characters).", true);
    byId("cowNumber").focus();
    return;
  }

  if (allTreatments.includes("NSAID") && !chosenDrug("nsaid")) {
    showToast("Select or enter the NSAID drug.", true);
    return;
  }
  if (allTreatments.includes("NSAID") && !byId("nsaidDoseMl").value) {
    showToast("Enter the NSAID dose in mL.", true);
    return;
  }
  if (allTreatments.includes("Antibiotic") && !chosenDrug("antibiotic")) {
    showToast("Select or enter the antibiotic drug.", true);
    return;
  }
  if (allTreatments.includes("Antibiotic") && !byId("antibioticDoseMl").value) {
    showToast("Enter the antibiotic dose in mL.", true);
    return;
  }
  if (allTreatments.includes("Nerve") && !byId("localAnaestheticDoseMl").value) {
    showToast("Enter the local anaesthetic dose in mL.", true);
    return;
  }

  const recordId = `record-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const photoIds = state.pendingPhotos.map((photo, index) =>
    `${recordId}-photo-${index + 1}`
  );

  const record = {
    id: recordId,
    sessionId: state.activeSession.id,
    date: localDateKey(),
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    farm: state.activeSession.farm,
    mob: state.activeSession.mob,
    operator: state.activeSession.operator,
    cow,
    severity: state.severity,
    foot: hoofDetails.map(detail => detail.foot),
    hoofDetails,
    lesion: uniqueValues(hoofDetails.flatMap(d=>d.sound?[d.lesion]:findingNames(d))).join(" + "),
    treatment: allTreatments,
    nsaidDoseMl: allTreatments.includes("NSAID") ? byId("nsaidDoseMl").value : "",
    nsaidDrug: allTreatments.includes("NSAID") ? chosenDrug("nsaid") : "",
    nsaidMilkWhp: allTreatments.includes("NSAID") ? byId("nsaidMilkWhp").value : "",
    nsaidMilkUnit: allTreatments.includes("NSAID") ? byId("nsaidMilkUnit").value : "",
    nsaidMeatWhp: allTreatments.includes("NSAID") ? byId("nsaidMeatWhp").value : "",
    nsaidMeatUnit: allTreatments.includes("NSAID") ? byId("nsaidMeatUnit").value : "",
    antibioticDoseMl: allTreatments.includes("Antibiotic") ? byId("antibioticDoseMl").value : "",
    antibioticDrug: allTreatments.includes("Antibiotic") ? chosenDrug("antibiotic") : "",
    antibioticMilkWhp: allTreatments.includes("Antibiotic") ? byId("antibioticMilkWhp").value : "",
    antibioticMilkUnit: allTreatments.includes("Antibiotic") ? byId("antibioticMilkUnit").value : "",
    antibioticMeatWhp: allTreatments.includes("Antibiotic") ? byId("antibioticMeatWhp").value : "",
    antibioticMeatUnit: allTreatments.includes("Antibiotic") ? byId("antibioticMeatUnit").value : "",
    outcome: [...state.outcome],
    followup: window.HoofFollowup.capture(),
    localAnaestheticDoseMl: allTreatments.includes("Nerve") ? byId("localAnaestheticDoseMl").value : "",
    photoIds,
    notes: byId("notes").value.trim()
  };

  const saveButton = byId("saveCowBtn");
  const originalButtonText = saveButton.textContent;
  saveButton.disabled = true;
  saveButton.textContent = state.pendingPhotos.length ? "Saving photos…" : "Saving…";

  const storedPhotoIds = [];

  try {
    for (let index = 0; index < state.pendingPhotos.length; index += 1) {
      const pending = state.pendingPhotos[index];
      const photoId = photoIds[index];

      await saveStoredPhoto({
        id: photoId,
        recordId,
        blob: pending.blob,
        createdAt: pending.createdAt || new Date().toISOString()
      });
      storedPhotoIds.push(photoId);
    }

    const records = allRecords();
    records.push(record);
    saveJSON(KEYS.records, records);

    state.lastSavedRecord = record;
    byId("lastSaved").textContent =
      `Last saved: Animal ${record.cow} · Score ${record.severity} · ${footText(record)}` +
      `${hoofDetailsText(record) ? " · " + hoofDetailsText(record) : ""}` +
      `${photoCount(record) ? ` · 📷 ${photoCount(record)}` : ""}`;

    showToast(
      `Animal ${cow} saved${photoCount(record) ? ` with ${photoCount(record)} photo${photoCount(record) === 1 ? "" : "s"}` : ""}`
    );
    clearCowForm(true);
    refreshSessionStats();
  } catch (error) {
    console.error(error);
    if (storedPhotoIds.length) {
      deleteStoredPhotos(storedPhotoIds).catch(console.warn);
    }
    showToast("Cow could not be saved because photo storage failed.", true);
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = originalButtonText;
  }
}

function repeatLastTreatment() {
  const last = state.lastSavedRecord || currentSessionRecords().slice(-1)[0];
  if (!last) {
    showToast("No previous animal to repeat.", true);
    return;
  }

  state.activeFoot = "";
  state.foot = [];
  state.hoofDetails = {};
  hoofDetailArray(last).forEach(detail => {
    const names=findingNames(detail).filter(n=>n!=="Stone between claws");
    state.hoofDetails[detail.foot] = {
      lesion: detail.sound?"No lesion found":names.join(" + "), sound:!!detail.sound,
      items:findingNames(detail).filter(n=>n!=="No lesion found"&&n!=="Stone between claws").map(n=>({id:"manual--"+n,lesion:n,claw:"",area:""})),
      wasFootrot:findingNames(detail).includes("Footrot"),treatment:[...(detail.treatment||[])]
    };
  });

  const first=Object.keys(state.hoofDetails)[0];
  if(first){applyScore(state.hoofDetails[first]);selectHoofTab(first);}else{setMultiChoice("foot",[]);setMultiChoice("treatment",[])}
  window.HoofFollowup.resetForm();
  setMultiChoice("outcome", Array.isArray(last.outcome) ? last.outcome : (last.outcome ? [last.outcome] : []));
  renderHoofAssignments();
  updateMedicinePanels();

  if ((last.treatment || []).includes("NSAID")) {
    const known = ["Metacam", "Key 10%"].includes(last.nsaidDrug);
    byId("nsaidDrug").value = known ? last.nsaidDrug : (last.nsaidDrug ? "Other" : "");
    byId("nsaidOtherDrug").value = known ? "" : (last.nsaidDrug || "");
    byId("nsaidOtherDrug").classList.toggle("hidden", known || !last.nsaidDrug);
    byId("nsaidDoseMl").value = last.nsaidDoseMl || "";
    byId("nsaidMilkWhp").value = last.nsaidMilkWhp || "";
    byId("nsaidMilkUnit").value = last.nsaidMilkUnit || "hours";
    byId("nsaidMeatWhp").value = last.nsaidMeatWhp || "";
    byId("nsaidMeatUnit").value = last.nsaidMeatUnit || "days";
  }

  if ((last.treatment || []).includes("Antibiotic")) {
    const known = ["Intracillin 300", "Depocillin"].includes(last.antibioticDrug);
    byId("antibioticDrug").value = known ? last.antibioticDrug : (last.antibioticDrug ? "Other" : "");
    byId("antibioticOtherDrug").value = known ? "" : (last.antibioticDrug || "");
    byId("antibioticOtherDrug").classList.toggle("hidden", known || !last.antibioticDrug);
    byId("antibioticDoseMl").value = last.antibioticDoseMl || "";
    byId("antibioticMilkWhp").value = last.antibioticMilkWhp || "";
    byId("antibioticMilkUnit").value = last.antibioticMilkUnit || "hours";
    byId("antibioticMeatWhp").value = last.antibioticMeatWhp || "";
    byId("antibioticMeatUnit").value = last.antibioticMeatUnit || "days";
  }

  byId("localAnaestheticDoseMl").value = last.localAnaestheticDoseMl || "";
  showToast("Last treatment details copied");
}

async function undoLastCow() {
  const sessionRecords = currentSessionRecords();

  if (!sessionRecords.length) {
    showToast("No animal to undo.", true);
    return;
  }

  const last = sessionRecords[sessionRecords.length - 1];

  if (!confirm(`Remove Animal ${last.cow}, the last saved record?`)) return;

  const records = allRecords();
  const lastIndex = records.findIndex(record => record.id === last.id);

  if (lastIndex === -1) {
    showToast("The last animal could not be found in records.", true);
    return;
  }

  records.splice(lastIndex, 1);
  saveJSON(KEYS.records, records);

  if (photoCount(last)) {
    try {
      await deleteStoredPhotos(last.photoIds);
    } catch (error) {
      console.warn("Cow record removed but one or more stored photos could not be deleted.", error);
    }
  }

  const remaining = currentSessionRecords();
  state.lastSavedRecord = remaining.length
    ? remaining[remaining.length - 1]
    : null;

  byId("lastSaved").textContent = state.lastSavedRecord
    ? `Last saved: Animal ${state.lastSavedRecord.cow} · Score ${state.lastSavedRecord.severity} · ${footText(state.lastSavedRecord)}`
    : "No animals saved this session.";

  refreshSessionStats();
  renderSummary();
  renderHistory();

  showToast(`Animal ${last.cow} removed from records`);
}

function refreshSessionStats() {
  const records = currentSessionRecords();
  const last = records[records.length - 1];
  byId("lastSavedPhotosBtn").classList.toggle("hidden", !photoCount(last));
  if (photoCount(last)) byId("lastSavedPhotosBtn").textContent = `Animal ${last.cow} photos / Share with Vet`;
  byId("sessionCount").textContent = records.length;
  byId("sideTotal").textContent = records.length;
  byId("sideHigh").textContent = records.filter(r => Number(r.severity) >= 4).length;
  byId("sideBlocks").textContent = records.filter(r => (r.treatment || []).includes("Block")).length;
  byId("sideRechecks").textContent = records.filter(r => (Array.isArray(r.outcome) ? r.outcome : [r.outcome]).includes("Revisit")).length;
}

function finishSession() {
  if (!state.activeSession || state.activeSession.finished) return;
  if (photoProcessing) { showToast("Wait until the photos have finished processing.", true); return; }
  if (byId("saveCowBtn").disabled) { showToast("Wait until the animal has finished saving.", true); return; }
  const unsaved = byId("cowNumber").value.trim() || byId("notes").value.trim() || state.severity || state.activeFoot || Object.keys(state.hoofDetails).length || state.outcome.length || state.pendingPhotos.length;
  if (unsaved && !confirm("There is an unsaved animal entry. Finish the session and discard this entry? Saved animals will be retained.")) return;
  const records = currentSessionRecords();

  if (!records.length && !confirm("Finish this session without any animal records?")) return;

  state.activeSession.finished = true;
  state.activeSession.endDateTime = new Date().toISOString();

  saveJSON(KEYS.active, state.activeSession);

  const sessions = allSessions().map(s =>
    s.id === state.activeSession.id ? state.activeSession : s
  );
  saveJSON(KEYS.sessions, sessions);

  clearCowForm(false);
  showScreen("summaryScreen");
}

function mostCommon(values) {
  const counts = {};
  values.filter(Boolean).forEach(v => counts[v] = (counts[v] || 0) + 1);
  return Object.entries(counts).sort((a,b) => b[1] - a[1])[0]?.[0] || "–";
}

function renderSummary() {
  if (!state.activeSession) return;

  const records = currentSessionRecords();
  byId("summaryState").textContent = state.activeSession.finished ? "SESSION COMPLETE" : "SESSION IN PROGRESS";
  byId("reopenSummaryBtn").textContent = state.activeSession.finished ? "Reopen session" : "Resume recording";
  byId("reopenSummaryBtn").disabled = !APPROVED_DEPLOYMENT;
  byId("newSessionBtn").disabled = !state.activeSession.finished;
  byId("summaryTitle").textContent = state.activeSession.farm;
  byId("summarySub").textContent = [
    state.activeSession.mob,
    new Date(state.activeSession.startDateTime).toLocaleDateString(),
    `${records.length} animals recorded`
  ].filter(Boolean).join(" · ");

  const photoAnimals = records.filter(record => photoCount(record)).length;
  byId("summaryPhotosBtn").textContent = `View animal photos (${photoAnimals})`;
  byId("metricTotal").textContent = records.length;
  byId("metricAverage").textContent = records.length
    ? (records.reduce((sum, r) => sum + Number(r.severity), 0) / records.length).toFixed(1)
    : "–";
  byId("metricLesion").textContent = mostCommon(records.flatMap(r => hoofDetailArray(r).flatMap(findingNames)));
  byId("metricFoot").textContent = mostCommon(records.flatMap(r => footArray(r)));

  const body = byId("summaryTableBody");
  body.innerHTML = "";

  if (!records.length) {
    body.innerHTML = '<tr><td colspan="6" class="empty-cell">No records in this session.</td></tr>';
    return;
  }

  records.forEach(r => {
    const row = document.createElement("tr");
    [
      r.cow,
      r.severity,
      footText(r) || "—",
      hoofDetailsText(r) || (r.lesion || "—"),
      treatmentLabel(r.treatment) || "—",
      r.notes || "—"
    ].forEach(value => {
      const td = document.createElement("td");
      td.textContent = value;
      row.appendChild(td);
    });
    body.appendChild(row);
  });
}


function createFarmerReport() {
  if (!state.activeSession) return;
  const records = currentSessionRecords();
  if (!records.length) {
    alert("There are no animal records in this session.");
    return;
  }
  openFarmerReportWindow(state.activeSession, records);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function shareFarmerReportForSession(session, records) {
  if (!session) return;

  if (!records.length) {
    alert("There are no animal records in this session.");
    return;
  }

  let reportBlob;
  try {
    reportBlob = await buildFarmerReportPdfBlob(session, records);
  } catch (error) {
    console.error(error);
    alert("The Farmer Report PDF could not be generated. Please reopen the app and try again.");
    return;
  }
  if (!reportBlob) return;

  const farm = session.farm || "Farm";
  const mob = session.mob || "";
  const reportDate = localDateKey(new Date(session.startDateTime || Date.now()));

  const safeFarm =
    farm.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() ||
    "farm";

  const filename =
    `hoof-trimming-report-${safeFarm}-${reportDate}.pdf`;

  const file = new File([reportBlob], filename, {
    type: "application/pdf"
  });

  const shareData = {
    title: `${getFarmerReportBrand().title} - ${farm}`,
    text: `Hoof trimming report for ${farm}${mob ? ", " + mob : ""}.`,
    files: [file]
  };

  if (
    navigator.share &&
    navigator.canShare &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share(shareData);
      return;
    } catch (error) {
      if (error && error.name === "AbortError") return;
      console.warn(
        "Direct file sharing was unavailable; using fallback.",
        error
      );
    }
  }

  downloadBlob(reportBlob, filename);

  const subject =
    `${getFarmerReportBrand().title} - ${farm} - ${reportDate}`;

  const body = [
    "Hi,",
    "",
    `Please find the hoof trimming report for ${farm}${mob ? ", " + mob : ""}, dated ${reportDate}.`,
    "",
    `Your device could not attach the PDF directly from the browser, so "${filename}" has been downloaded. Please attach it before sending.`,
    "",
    "Regards"
  ].join("\n");

  window.setTimeout(
    () => openOutlookEmail(subject, body),
    350
  );
}

async function shareFarmerReport() {
  if (!state.activeSession) return;
  return shareFarmerReportForSession(
    state.activeSession,
    currentSessionRecords()
  );
}

async function shareStoredSessionReport(sessionId) {
  const session = allSessions().find(item => item.id === sessionId);
  if (!session) {
    alert("That saved session could not be found.");
    return;
  }

  const records = recordsForSession(sessionId);
  return shareFarmerReportForSession(session, records);
}

function openOutlookEmail(subjectText, bodyText) {
  const mailto =
    `mailto:?subject=${encodeURIComponent(subjectText)}&body=${encodeURIComponent(bodyText)}`;
  window.location.href = mailto;
}

function exportRecords(records, filename) {
  if (!records.length) {
    alert("There are no records to export.");
    return;
  }

  const headers = [
    "Date", "Time", "Farm", "Mob", "Operator",
    "Cow Number", "Severity", "Hoof/Hooves", "Hoof Details", "Lesion", "Treatment",
    "NSAID Drug", "NSAID Dose mL", "NSAID Milk WHP", "NSAID Milk Unit", "NSAID Meat WHP", "NSAID Meat Unit",
    "Antibiotic Drug", "Antibiotic Dose mL", "Antibiotic Milk WHP", "Antibiotic Milk Unit", "Antibiotic Meat WHP", "Antibiotic Meat Unit",
    "Local Anaesthetic Dose mL", "Outcome(s)", "Notes", "Claw by hoof", "Descriptors by hoof"
  ];

  const rows = records.map(r => [
    r.date, r.time, r.farm, r.mob, r.operator,
    r.cow, r.severity, footText(r), hoofDetailsText(r), r.lesion, (r.treatment || []).join(" + "),
    r.nsaidDrug || "", r.nsaidDoseMl || "", r.nsaidMilkWhp || "", r.nsaidMilkUnit || "", r.nsaidMeatWhp || "", r.nsaidMeatUnit || "",
    r.antibioticDrug || "", r.antibioticDoseMl || "", r.antibioticMilkWhp || "", r.antibioticMilkUnit || "", r.antibioticMeatWhp || "", r.antibioticMeatUnit || "",
    r.localAnaestheticDoseMl || "", (Array.isArray(r.outcome) ? r.outcome : (r.outcome ? [r.outcome] : [])).join(" + "), r.notes,
    hoofDetailArray(r).filter(d=>d.claw).map(d=>d.foot+": "+d.claw).join("; "),
    hoofDetailArray(r).filter(d=>d.descriptors?.length).map(d=>d.foot+": "+d.descriptors.join(", ")).join("; ")
  ]);

  const escapeCsv = value => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const csv = [headers, ...rows]
    .map(row => row.map(escapeCsv).join(","))
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// Delete only one finished session. Read strictly before any destructive change;
// do not let a corrupt storage value silently fall back to an empty array.
let deletingSession = false;
async function deleteSession(sessionId) {
  if (!sessionId || deletingSession) return;
  if (byId("saveCowBtn").disabled) { alert("Wait until the animal has finished saving."); return; }
  const read = () => {
    const raw = [KEYS.records, KEYS.sessions, KEYS.active].map(key => localStorage.getItem(key));
    const records = raw[0] === null ? [] : JSON.parse(raw[0]);
    const sessions = raw[1] === null ? [] : JSON.parse(raw[1]);
    const active = raw[2] === null ? null : JSON.parse(raw[2]);
    if (!Array.isArray(records) || !Array.isArray(sessions) || records.some(r => !r || typeof r !== "object") || sessions.some(s => !s || typeof s !== "object") || (active !== null && (typeof active !== "object" || Array.isArray(active)))) throw new Error("Unexpected storage format");
    return {raw, records, sessions, active};
  };
  let snapshot;
  try { snapshot = read(); } catch (error) { console.error(error); alert("Saved data could not be read safely. Nothing was deleted."); return; }
  const {raw, records, sessions, active} = snapshot;
  if ([active, state.activeSession].some(s => s && !s.finished)) { alert("Finish your current session before deleting a saved session."); return; }
  const matches = sessions.filter(s => s.id === sessionId);
  if (matches.length !== 1 || !matches[0].finished) { alert("Only a single, finished saved session can be deleted. Refresh Previous Sessions and try again."); return; }
  const session = matches[0];
  const removed = records.filter(r => r.sessionId === sessionId);
  const remaining = records.filter(r => r.sessionId !== sessionId);
  const references = rows => rows.flatMap(r => Array.isArray(r.photoIds) ? r.photoIds.filter(id => typeof id === "string" && id) : []);
  const retainedPhotoIds = new Set(references(remaining));
  const photoIds = [...new Set(references(removed))].filter(id => !retainedPhotoIds.has(id));
  const tasks = removed.filter(r => r.followup).length;
  const date = session.startDateTime ? new Date(session.startDateTime).toLocaleDateString() : "Date not recorded";
  if (!confirm(`Permanently delete this session?\n\n${session.farm || "Unnamed farm"} · ${session.mob || "No mob"} · ${date}\n${removed.length} animal record(s), ${photoIds.length} photo reference(s), ${tasks} follow-up task(s).\n\nOnly this session will be removed. This cannot be undone in the app. Previously exported reports, backups and calendar reminders are not deleted.\n\nMake sure you have a backup if these are real records.`)) return;
  // Detect any changes since the confirmation was prepared (e.g. another tab).
  const keys = [KEYS.records, KEYS.sessions, KEYS.active];
  try { if (keys.some((key,i) => localStorage.getItem(key) !== raw[i])) { alert("Saved data changed. Nothing was deleted. Try again."); renderHistory(); return; } } catch (error) { alert("Storage is unavailable. Nothing was deleted."); return; }
  deletingSession = true;
  const progress = byId("deleteSessionProgress");
  const touched = [];
  try {
    // Commit metadata before touching photos; if storage fails, restore only
    // the keys successfully written and leave every photo intact.
    const changes = [[KEYS.records, JSON.stringify(remaining)], [KEYS.sessions, JSON.stringify(sessions.filter(s => s.id !== sessionId))]];
    if (active?.id === sessionId) changes.push([KEYS.active, null]);
    for (const [key, value] of changes) {
      if (value === null) localStorage.removeItem(key); else localStorage.setItem(key,value);
      touched.push(key);
    }
  } catch (error) {
    console.error(error);
    let rollbackFailed = false;
    for (const key of touched.reverse()) {
      try { const value = raw[keys.indexOf(key)]; if (value === null) localStorage.removeItem(key); else localStorage.setItem(key,value); } catch (rollbackError) { rollbackFailed = true; console.error(rollbackError); }
    }
    deletingSession = false;
    alert(rollbackFailed ? "Storage failed and the original session could not be fully restored. No photos were removed. Stop recording and check your backup before continuing." : "The session could not be deleted. Your records were restored and no photos were removed.");
    renderHistory();
    return;
  }
  if (state.activeSession?.id === sessionId) {
    state.activeSession = null;
    state.lastSavedRecord = null;
    byId("farmInput").value = "";
    byId("mobInput").value = "";
    byId("headerSubtitle").textContent = `Private lameness recording · ${APP_VERSION}`;
    byId("lastSaved").textContent = "No animals saved this session.";
    clearCowForm(false);
  }
  // The modal keeps other actions on this tab out of the way while IndexedDB
  // removes only photo IDs that are no longer referenced by another record.
  let cleanupFailed = false;
  try {
    if (photoIds.length) {
      progress.showModal();
      await deleteStoredPhotos(photoIds);
    }
  } catch (error) { cleanupFailed = true; console.warn("Session removed; photo cleanup failed", error); }
  finally { if (progress.open) progress.close(); deletingSession = false; }
  showScreen("historyScreen");
  if (cleanupFailed) alert("The selected session, records and follow-ups were removed, but some associated photo files could not be removed from local storage. Other sessions are unchanged. Contact IT for storage cleanup if needed.");
  else showToast("Selected session deleted.");
}

function renderHistorySessions() {
  const sessionList = byId("historySessionList");
  if (!sessionList) return;

  const records = allRecords();
  const sessions = allSessions()
    .map(session => ({
      session,
      records: records.filter(record => record.sessionId === session.id)
    }))
    .sort((a, b) =>
      new Date(b.session.startDateTime || 0) - new Date(a.session.startDateTime || 0)
    );

  sessionList.innerHTML = "";

  if (!sessions.length) {
    sessionList.innerHTML =
      '<div class="last-saved">No saved sessions yet.</div>';
    return;
  }

  sessions.forEach(({ session, records: sessionRecords }) => {
    const item = document.createElement("div");
    item.className = "history-session-item";

    const main = document.createElement("div");
    main.className = "history-session-main";

    const title = document.createElement("strong");
    title.textContent = session.farm || "Unnamed farm";

    const meta = document.createElement("span");
    const dateText = session.startDateTime
      ? new Date(session.startDateTime).toLocaleDateString()
      : (sessionRecords[0]?.date || "Date not recorded");

    meta.textContent = [
      dateText,
      session.mob || "No mob",
      `${sessionRecords.length} animal${sessionRecords.length === 1 ? "" : "s"}`,
      session.finished ? "Finished" : "In progress"
    ].join(" · ");

    const actions = document.createElement("div");
    actions.className = "history-session-actions";
    const reopen = document.createElement("button");
    reopen.type = "button";
    reopen.className = "primary-xl";
    reopen.dataset.reopenSession = session.id;
    reopen.textContent = session.finished ? "Reopen session" : "Resume session";
    reopen.disabled = !APPROVED_DEPLOYMENT;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary-button";
    button.disabled = !sessionRecords.length;
    button.dataset.resendSessionReport = session.id;
    button.textContent = "Resend Farmer Report";

    main.appendChild(title);
    main.appendChild(meta);
    item.appendChild(main);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "session-delete-button secondary-button";
    remove.dataset.deleteSession = session.id;
    remove.textContent = "Delete session";
    remove.disabled = deletingSession || !session.finished || !!(state.activeSession && !state.activeSession.finished);
    remove.title = remove.disabled ? "Finish the active session before deleting" : "Permanently delete this session";
    const photos = document.createElement("button");
    photos.type = "button";
    photos.className = "secondary-button session-photos-button";
    photos.dataset.sessionPhotos = session.id;
    const animalCount = sessionRecords.filter(record => photoCount(record)).length;
    photos.textContent = `View animal photos (${animalCount})`;
    photos.disabled = !animalCount;
    actions.append(photos, reopen, button, remove);
    item.appendChild(actions);
    sessionList.appendChild(item);
  });
}

function renderHistory() {
  renderHistorySessions();
  renderStorageStatus();

  const query = byId("historySearch").value.trim().toLowerCase();
  const records = allRecords()
    .slice()
    .reverse()
    .filter(r => [
      r.date, r.farm, r.mob, r.cow, r.severity, footText(r),
      r.lesion, hoofDetailsText(r), (r.treatment || []).join(" "), r.notes
    ].join(" ").toLowerCase().includes(query));

  const body = byId("historyTableBody");
  body.innerHTML = "";

  if (!records.length) {
    body.innerHTML = '<tr><td colspan="10" class="empty-cell">No matching records.</td></tr>';
    return;
  }

  records.forEach(r => {
    const row = document.createElement("tr");
    [
      r.date,
      r.farm,
      r.mob || "—",
      r.cow,
      r.severity,
      footText(r) || "—",
      hoofDetailsText(r) || (r.lesion || "—"),
      treatmentLabel(r.treatment) || "—"
    ].forEach(value => {
      const td = document.createElement("td");
      td.textContent = value;
      row.appendChild(td);
    });

    const photosTd = document.createElement("td");
    if (photoCount(r)) {
      const photoButton = document.createElement("button");
      photoButton.type = "button";
      photoButton.className = "history-photo-button";
      photoButton.dataset.viewCowPhotos = r.id;
      photoButton.textContent = `📷 ${photoCount(r)}`;
      photosTd.appendChild(photoButton);
    } else {
      photosTd.textContent = "—";
    }
    row.appendChild(photosTd);

    const vetTd = document.createElement("td");
    if (photoCount(r)) {
      const vetButton = document.createElement("button");
      vetButton.type = "button";
      vetButton.className = "history-vet-button";
      vetButton.dataset.shareVetReference = r.id;
      vetButton.textContent = "Share with Vet";
      vetTd.appendChild(vetButton);
    } else {
      vetTd.textContent = "—";
    }
    row.appendChild(vetTd);

    body.appendChild(row);
  });
}

function newSession() {
  if (state.activeSession && !state.activeSession.finished) { alert("Finish your current session before starting a new one."); return; }
  state.activeSession = null;
  state.lastSavedRecord = null;
  localStorage.removeItem(KEYS.active);
  byId("farmInput").value = "";
  byId("mobInput").value = "";
  byId("headerSubtitle").textContent = `Private lameness recording · ${APP_VERSION}`;
  byId("lastSaved").textContent = "No animals saved this session.";
  clearCowForm(false);
  showScreen("startScreen");
}

document.querySelectorAll('[data-group="foot"] button').forEach(button => {
  button.addEventListener("click", () => selectHoofTab(button.dataset.value));
});

document.querySelectorAll('[data-group="treatment"] button').forEach(button => {
  button.addEventListener("click", () => {
    if (!state.activeFoot) {
      showToast("Choose a hoof tab first.", true);
      return;
    }

    const detail = ensureActiveHoofDetail();
    const value = button.dataset.value;
    if(!detail.lesion&&!detail.treatment.includes(value))return;
    detail.auto=(detail.auto||[]).filter(t=>value!=="No"&&t!==value);
    detail.treatment = detail.treatment.includes(value)
      ? detail.treatment.filter(item => item !== value)
      : value === "No" ? ["No"] : [...detail.treatment.filter(t=>t!=="No"), value];

    setMultiChoice("treatment", detail.treatment);
    renderHoofAssignments();
    updateMedicinePanels();
  });
});

let cowNumberBlurAt = 0;
let intentionalNotesTap = false;
let movingFromCowNumber = false;

function moveCowNumberToHoofTabs() {
  const cowNumber = byId("cowNumber");
  if (!cowNumber.value.trim()) {
    showToast("Enter the animal ID first.", true);
    cowNumber.focus();
    return;
  }

  if (movingFromCowNumber) return;
  movingFromCowNumber = true;

  // Close whichever field the phone keyboard has moved focus to.
  if (document.activeElement && typeof document.activeElement.blur === "function") {
    document.activeElement.blur();
  }

  // Move the page to hoof selection without selecting a hoof automatically.
  window.setTimeout(() => {
    const hoofTabsSection = byId("hoofTabsSection");
    if (hoofTabsSection) {
      hoofTabsSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }

    movingFromCowNumber = false;
    intentionalNotesTap = false;
  }, 100);
}

const cowNumberInput = byId("cowNumber");
const cowNumberNextTarget = byId("cowNumberNextTarget");
const notesInput = byId("notes");

// Keyboard mode is a UI preference for the current recording run. It does not
// alter the stored record schema or convert any identifier to a number.
function setAnimalIdMode(birthMode, focus = false) {
  cowNumberInput.inputMode = birthMode ? "text" : "numeric";
  cowNumberInput.placeholder = birthMode ? "ABCD-24-0123" : "Enter number";
  cowNumberInput.classList.toggle("birth-id-input", birthMode);
  byId("numericIdMode").setAttribute("aria-pressed", String(!birthMode));
  byId("birthIdMode").setAttribute("aria-pressed", String(birthMode));
  if (focus) cowNumberInput.focus();
}
byId("numericIdMode").addEventListener("click", () => setAnimalIdMode(false, true));
byId("birthIdMode").addEventListener("click", () => setAnimalIdMode(true, true));
// The normal birth-ID pattern is four letters, a two-digit year and an
// animal number. Only format matching IDs; keep other tag formats unchanged.
function formatBirthId(value, live = true) {
  if (/^[A-Za-z]{4}-[0-9]{4}-[0-9]+$/.test(value)) return value;
  const candidate = value.replace(/-{2,}/g, "-");
  const complete = candidate.match(/^([A-Za-z]{4})-?([0-9]{2})-?([0-9]+)$/);
  if (complete) return `${complete[1]}-${complete[2]}-${complete[3]}`;
  if (!live) return value; // Never silently complete a partial ID on save.
  const partial = candidate.match(/^([A-Za-z]{4})-?([0-9]{0,2})-?$/);
  if (!partial) return value;
  const [, participant, year] = partial;
  return `${participant}-${year}${year.length === 2 ? "-" : ""}`;
}

function updateBirthIdFormatting(event) {
  if (event.isComposing) return;
  if (cowNumberInput.inputMode === "numeric" && /[^0-9]/.test(cowNumberInput.value)) {
    setAnimalIdMode(true);
  }
  if (cowNumberInput.inputMode !== "text") return;
  // Do not reinsert a separator immediately after Backspace/Delete. The next
  // insertion restores the normal pattern, and save normalises complete IDs.
  if ((event.inputType || "").startsWith("delete")) return;
  const old = cowNumberInput.value;
  const formatted = formatBirthId(old);
  if (formatted === old || formatted.length > cowNumberInput.maxLength) return;
  // Map the caret by non-separator characters so mid-field edits and pastes
  // do not force the cursor to the end of the identifier.
  const caret = cowNumberInput.selectionEnd ?? old.length;
  const count = old.slice(0, caret).replace(/-/g, "").length;
  let next = 0, seen = 0;
  while (next < formatted.length && seen < count) {
    if (formatted[next] !== "-") seen++;
    next++;
  }
  if (caret === old.length) next = formatted.length;
  else while (formatted[next] === "-") next++;
  cowNumberInput.value = formatted;
  cowNumberInput.setSelectionRange(next, next);
}
cowNumberInput.addEventListener("input", updateBirthIdFormatting);
cowNumberInput.addEventListener("compositionend", updateBirthIdFormatting);

// Android/Chrome and hardware keyboards normally send Enter.
["keydown", "keyup"].forEach(eventName => {
  cowNumberInput.addEventListener(eventName, event => {
    if (event.key !== "Enter") return;

    event.preventDefault();
    event.stopPropagation();

    if (eventName === "keydown") {
      moveCowNumberToHoofTabs();
    }
  });
});

// iPhone/iPad and some Android keyboards treat the keypad "Next" button as
// native focus navigation instead of an Enter key. The hidden target catches
// that navigation before it can reach Notes.
cowNumberNextTarget.addEventListener("focus", () => {
  moveCowNumberToHoofTabs();
});

// Fallback for browsers that skip the hidden target and move directly from
// Cow number to Notes. A deliberate tap on Notes is still allowed.
cowNumberInput.addEventListener("blur", () => {
  cowNumberBlurAt = Date.now();
});

notesInput.addEventListener("pointerdown", () => {
  intentionalNotesTap = true;
});

notesInput.addEventListener("touchstart", () => {
  intentionalNotesTap = true;
}, { passive: true });

notesInput.addEventListener("focus", () => {
  const cameStraightFromCowNumber =
    Date.now() - cowNumberBlurAt < 1200;

  if (cameStraightFromCowNumber && !intentionalNotesTap) {
    window.setTimeout(moveCowNumberToHoofTabs, 0);
    return;
  }

  intentionalNotesTap = false;
});

byId("takePhotoBtn").addEventListener("click", () => {
  if (state.pendingPhotos.length >= MAX_PHOTOS_PER_COW) {
    showToast(`Maximum ${MAX_PHOTOS_PER_COW} photos per animal.`, true);
    return;
  }
  byId("takePhotoInput").click();
});

byId("choosePhotoBtn").addEventListener("click", () => {
  if (state.pendingPhotos.length >= MAX_PHOTOS_PER_COW) {
    showToast(`Maximum ${MAX_PHOTOS_PER_COW} photos per animal.`, true);
    return;
  }
  byId("choosePhotoInput").click();
});

byId("takePhotoInput").addEventListener("change", async event => {
  await addPhotoFiles(event.target.files);
  event.target.value = "";
});

byId("choosePhotoInput").addEventListener("change", async event => {
  await addPhotoFiles(event.target.files);
  event.target.value = "";
});

byId("pendingPhotoGrid").addEventListener("click", event => {
  const button = event.target.closest("[data-remove-pending-photo]");
  if (!button) {
    const preview = event.target.closest("[data-preview-pending-photo]");
    if (preview) openPendingPhoto(preview.dataset.previewPendingPhoto);
    return;
  }

  const index = state.pendingPhotos.findIndex(
    photo => photo.tempId === button.dataset.removePendingPhoto
  );
  if (index === -1) return;

  const [removed] = state.pendingPhotos.splice(index, 1);
  if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
  renderPendingPhotos();
});

byId("historyTableBody").addEventListener("click", event => {
  const viewButton = event.target.closest("[data-view-cow-photos]");
  if (viewButton) {
    openPhotoModal(viewButton.dataset.viewCowPhotos);
    return;
  }

  const shareButton = event.target.closest("[data-share-vet-reference]");
  if (shareButton) {
    openPhotoModal(shareButton.dataset.shareVetReference);
  }
});

byId("photoModalCloseBtn").addEventListener("click", closePhotoModal);
byId("photoModalCloseBottomBtn").addEventListener("click", closePhotoModal);
byId("photoModal").addEventListener("click", event => {
  if (event.target === byId("photoModal")) closePhotoModal();
});
byId("photoModal").addEventListener("cancel", event => { event.preventDefault(); closePhotoModal(); });
byId("photoModalShareBtn").addEventListener("click", shareVetReference);
byId("photoModalEmailBtn").addEventListener("click", openVetPhotoEmail);
byId("lastSavedPhotosBtn").addEventListener("click", () => {
  const last = currentSessionRecords().slice(-1)[0];
  if (last) openPhotoModal(last.id);
});
byId("recordSessionPhotosBtn").addEventListener("click", () => openSessionPhotos(state.activeSession?.id, "recordScreen"));
byId("summaryPhotosBtn").addEventListener("click", () => openSessionPhotos(state.activeSession?.id, "summaryScreen"));
byId("sessionPhotosSearch").addEventListener("input", renderSessionPhotos);
byId("sessionPhotosBackBtn").addEventListener("click", () => {
  showScreen(sessionPhotosReturn);
  window.scrollTo(0, sessionPhotosReturnScroll);
});

byId("startSessionBtn").addEventListener("click", startSession);
byId("viewPreviousSessionsBtn").addEventListener("click", () => {
  showScreen("historyScreen");
});
byId("saveCowBtn").addEventListener("click", saveCow);
byId("clearCowBtn").addEventListener("click", () => clearCowForm(true));
byId("repeatLastBtn").addEventListener("click", repeatLastTreatment);
byId("undoBtn").addEventListener("click", undoLastCow);
byId("finishSessionBtn").addEventListener("click", finishSession);
byId("newSessionBtn").addEventListener("click", newSession);
byId("reopenSummaryBtn").addEventListener("click", () => { if (state.activeSession) reopenSession(state.activeSession.id); });
byId("farmerReportBtn").addEventListener("click", createFarmerReport);
byId("shareFarmerReportBtn").addEventListener("click", shareFarmerReport);
byId("clearActiveHoofBtn").addEventListener("click", clearActiveHoof);
byId("clearHoofAssignmentsBtn").addEventListener("click", () => {
  state.activeFoot = "";
  state.foot = [];
  state.hoofDetails = {};
  setMultiChoice("foot", []);
  setSingleChoice("lesion", "");
  setMultiChoice("treatment", []);
  renderHoofAssignments();
  updateMedicinePanels();
  showToast("All hoof details cleared");
});
byId("hoofAssignmentsPreview").addEventListener("click", event => {
  const button = event.target.closest("[data-remove-hoof]");
  if (!button) return;

  const hoof = button.dataset.removeHoof;
  delete state.hoofDetails[hoof];

  if (state.activeFoot === hoof) {
    state.activeFoot = "";
    state.foot = [];
    setMultiChoice("foot", []);
    setSingleChoice("lesion", "");
    setMultiChoice("treatment", []);
  }

  renderHoofAssignments();
  updateMedicinePanels();
});

byId("exportCsvBtn").addEventListener("click", () => {
  if (!state.activeSession) return;

  const exportDate = localDateKey();
  const filename =
    `hoof-records-${state.activeSession.farm.replace(/\s+/g, "-").toLowerCase()}-${exportDate}.csv`;

  exportRecords(currentSessionRecords(), filename);

  const farm = state.activeSession.farm || "Farm";
  const mob = state.activeSession.mob || "Mob";
  const subject = `Hoof Records CSV - ${farm} - ${mob} - ${exportDate}`;
  const body = [
    "Hi,",
    "",
    `Please find attached the hoof records CSV for ${farm}, ${mob}, dated ${exportDate}.`,
    "",
    `The file "${filename}" has downloaded to this device.`,
    "Please attach it from the Downloads folder before sending.",
    "",
    "Regards"
  ].join("\\n");

  window.setTimeout(() => openOutlookEmail(subject, body), 350);
});

byId("exportAllBtn").addEventListener("click", () => {
  const exportDate = localDateKey();
  const filename = `hoof-records-all-${exportDate}.csv`;

  exportRecords(allRecords(), filename);

  const subject = `All Hoof Records CSV - ${exportDate}`;
  const body = [
    "Hi,",
    "",
    "Please find attached the complete hoof records CSV export.",
    "",
    `The file "${filename}" has downloaded to this device.`,
    "Please attach it from the Downloads folder before sending.",
    "",
    "Regards"
  ].join("\\n");

  window.setTimeout(() => openOutlookEmail(subject, body), 350);
});

byId("backToRecordsBtn").addEventListener("click", () => showScreen("historyScreen"));
byId("historyBackBtn").addEventListener("click", () => {
  showScreen(state.activeSession ? "summaryScreen" : "startScreen");
});

byId("historySearch").addEventListener("input", renderHistory);
byId("deleteSessionProgress").addEventListener("cancel", event => event.preventDefault());

byId("historySessionList").addEventListener("click", event => {
  const photos = event.target.closest("[data-session-photos]");
  if (photos) { openSessionPhotos(photos.dataset.sessionPhotos, "historyScreen"); return; }
  const remove = event.target.closest("[data-delete-session]");
  if (remove) { deleteSession(remove.dataset.deleteSession); return; }
  const reopen = event.target.closest("[data-reopen-session]");
  if (reopen) { reopenSession(reopen.dataset.reopenSession); return; }
  const button = event.target.closest("[data-resend-session-report]");
  if (!button) return;

  shareStoredSessionReport(button.dataset.resendSessionReport);
});


function applyMedicineDefaults(prefix, drug) {
  byId(prefix + "OtherDrug").classList.toggle("hidden", drug !== "Other");

  const defaults = CONFIG.medicines[prefix]?.[drug];
  if (!defaults) {
    byId(prefix + "MilkWhp").value = "";
    byId(prefix + "MeatWhp").value = "";
    byId(prefix + "MilkUnit").value = "hours";
    byId(prefix + "MeatUnit").value = "days";
    return;
  }

  byId(prefix + "MilkWhp").value = String(defaults.milk.value);
  byId(prefix + "MilkUnit").value = defaults.milk.unit;
  byId(prefix + "MeatWhp").value = String(defaults.meat.value);
  byId(prefix + "MeatUnit").value = defaults.meat.unit;
}

byId("nsaidDrug").addEventListener("change", event => {
  applyMedicineDefaults("nsaid", event.target.value);
});

byId("antibioticDrug").addEventListener("change", event => {
  applyMedicineDefaults("antibiotic", event.target.value);
});

byId("clearAllBtn").addEventListener("click", async () => {
  if (!confirm("Delete all saved records, sessions, follow-ups and animal photos from this device?")) return;
  localStorage.removeItem(KEYS.records);
  localStorage.removeItem(KEYS.sessions);
  localStorage.removeItem(KEYS.active);
  localStorage.setItem(KEYS.schema, String(DATA_SCHEMA_VERSION));
  try {
    await clearStoredPhotos();
  } catch (error) {
    console.warn("Records were cleared, but photo storage could not be fully cleared.", error);
  }
  renderHistory();
});

byId("backupAllDataBtn").addEventListener("click", backupAllDeviceData);
byId("restoreBackupBtn").addEventListener("click", () => byId("restoreBackupInput").click());
byId("restoreBackupInput").addEventListener("change", async event => {
  const file = event.target.files?.[0];
  event.target.value = "";
  await restoreDeviceBackup(file);
});

document.querySelectorAll("[data-nav]").forEach(button => {
  button.addEventListener("click", () => {
    if (button.dataset.nav === "recordScreen" && state.activeSession?.finished) reopenSession(state.activeSession.id);
    else showScreen(button.dataset.nav);
  });
});

byId("deploymentWarning").classList.toggle("hidden", APPROVED_DEPLOYMENT);
byId("startSessionBtn").disabled = !APPROVED_DEPLOYMENT;
byId("releaseFingerprint").textContent = CONFIG.deployment.releaseFingerprint;
runDataMigrations();
updateMedicinePanels();
const restored = loadJSON(KEYS.active, null);
if (restored && !restored.finished) {
  state.activeSession = restored;
  state.lastSavedRecord = currentSessionRecords().slice(-1)[0] || null;
  setAnimalIdMode(/[^0-9]/.test(String(state.lastSavedRecord?.cow ?? "")));
  updateSessionHeader();
  if (state.lastSavedRecord) {
    byId("lastSaved").textContent =
      `Last saved: Animal ${state.lastSavedRecord.cow} · Score ${state.lastSavedRecord.severity} · ${footText(state.lastSavedRecord)}` +
      `${photoCount(state.lastSavedRecord) ? ` · 📷 ${photoCount(state.lastSavedRecord)}` : ""}`;
  }
  showScreen("recordScreen");
} else {
  showScreen("startScreen");
}
// PWA_INSTALL_LOGIC_V2
let deferredInstallPrompt=null;
const installAppBtn=document.getElementById("installAppBtn");
const standalone=window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
if(installAppBtn&&!standalone) installAppBtn.classList.remove("hidden");
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredInstallPrompt=e;installAppBtn?.classList.remove("hidden");});
installAppBtn?.addEventListener("click",async()=>{if(deferredInstallPrompt){deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;}else{alert(/iphone|ipad|ipod/i.test(navigator.userAgent)?"In Safari, tap Share, then Add to Home Screen.":"Open your browser menu and choose Install app or Add to Home screen.");}});
window.addEventListener("appinstalled",()=>installAppBtn?.classList.add("hidden"));
window.addEventListener("load", () => {
  initialiseAppUpdates();
});

// 2.5.14 — explicit, non-destructive application-shell updates.
// Registration updates are independent of localStorage and IndexedDB.
async function initialiseAppUpdates() {
  const status = byId("appUpdateStatus");
  const check = byId("checkAppUpdateBtn");
  const apply = byId("applyAppUpdateBtn");
  const notice = byId("updateSessionNotice");
  byId("appReleaseVersion").textContent = APP_VERSION;
  if (!("serviceWorker" in navigator)) {
    status.textContent = "App updates are managed by your browser.";
    check.disabled = true;
    return;
  }

  let registration;
  let busy = false;
  let applying = false;
  let reloadNeeded = false;
  let controller = navigator.serviceWorker.controller;
  let lastCheck = 0;
  let watching = false;
  const observed = new WeakSet();
  const onStart = () => byId("startScreen").classList.contains("active") && !state.activeSession;
  const ready = () => Boolean(registration?.waiting || reloadNeeded);

  function renderUpdate() {
    const available = ready();
    apply.classList.toggle("hidden", !available);
    apply.disabled = applying;
    check.disabled = busy || applying;
    byId("startSessionBtn").disabled = applying || !APPROVED_DEPLOYMENT;
    byId("viewPreviousSessionsBtn").disabled = applying;
    notice.classList.toggle("hidden", !available || onStart());
    notice.textContent = available ? "App update ready. Finish your session and return to the start screen to update." : "";
    if (available && !applying) status.textContent = "Update ready. Saved records and photos will stay on this device.";
  }

  function watchWorker(worker) {
    if (!worker || observed.has(worker)) return;
    observed.add(worker);
    worker.addEventListener("statechange", () => {
      if (worker.state === "installed" && registration.waiting) renderUpdate();
      if (worker.state === "redundant" && !ready() && !applying) status.textContent = "Update could not be prepared. Try again when online.";
      if (worker.state === "activated" && !ready() && !applying) status.textContent = "App ready for offline use.";
    });
  }

  function workerRelease(worker) {
    return new Promise(resolve => {
      if (!worker) return resolve(null);
      const channel = new MessageChannel();
      const timer = setTimeout(() => { channel.port1.close(); resolve(null); }, 1200);
      channel.port1.onmessage = event => { clearTimeout(timer); channel.port1.close(); resolve(event.data); };
      try { worker.postMessage({ type: "GET_RELEASE" }, [channel.port2]); }
      catch (error) { clearTimeout(timer); channel.port1.close(); resolve(null); }
    });
  }

  async function checkForUpdates() {
    if (busy || applying) return;
    if (ready()) { renderUpdate(); return; }
    busy = true;
    lastCheck = Date.now();
    status.textContent = "Checking for updates…";
    renderUpdate();
    try {
      registration ||= await navigator.serviceWorker.getRegistration("./sw.js");
      if (!navigator.onLine && !registration) { status.textContent = "Offline — connect to check for updates."; return; }
      if (navigator.onLine && (!registration || registration.updateViaCache !== "none")) {
        registration = await navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" });
      }
      if (!watching) {
        registration.addEventListener("updatefound", () => watchWorker(registration.installing));
        watching = true;
      }
      watchWorker(registration.installing);
      if (navigator.onLine && !registration.waiting) await registration.update();
      watchWorker(registration.installing);
      const version = await workerRelease(navigator.serviceWorker.controller);
      if (version && version !== APP_VERSION) reloadNeeded = true;
      if (!ready()) status.textContent = registration.installing ? "Preparing app update…" : !navigator.onLine ? "Offline — connect to check for updates." : "No newer update detected.";
    } catch (error) {
      console.warn("App update check failed", error);
      status.textContent = "Could not check for updates. Keep using the app and try again when online.";
    } finally {
      busy = false;
      renderUpdate();
    }
  }

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    const previous = controller;
    controller = navigator.serviceWorker.controller;
    if (applying && onStart()) { location.reload(); return; }
    // Another tab may have activated a worker. Never reload this recording session automatically.
    if (previous && previous !== controller) reloadNeeded = true;
    renderUpdate();
  });
  apply.addEventListener("click", () => {
    if (!onStart() || !ready() || applying) return;
    if ((byId("farmInput").value.trim() || byId("mobInput").value.trim()) && !confirm("Update now? Unsaved start-screen details will be cleared. Saved records and photos are kept.")) return;
    applying = true;
    status.textContent = "Applying update…";
    renderUpdate();
    if (!registration?.waiting) { location.reload(); return; }
    registration.waiting.postMessage({ type: "ACTIVATE_UPDATE" });
    // If activation stalls, allow another attempt rather than clearing browser storage.
    setTimeout(() => {
      if (!applying) return;
      applying = false;
      renderUpdate();
      status.textContent = "Update is taking longer than expected. Try again or reopen the app online.";
    }, 15000);
  });
  check.addEventListener("click", () => checkForUpdates());
  document.addEventListener("hoof-screen-change", renderUpdate);
  window.addEventListener("online", () => checkForUpdates());
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && Date.now() - lastCheck > 30000) checkForUpdates();
  });
  setInterval(() => { if (!document.hidden) checkForUpdates(); }, 5 * 60 * 1000);
  // Let the first frame render before doing network update work. Manual checks remain immediate.
  requestAnimationFrame(() => setTimeout(checkForUpdates, 1000));
}

window.HoofFollowup.init();
