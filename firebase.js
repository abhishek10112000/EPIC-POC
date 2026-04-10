/* ═══════════════════════════════════════════════════════
   EPIC Cars — firebase.js  v1.0
   Cloud backend: Firestore + Firebase Storage
   Replace YOUR_* placeholders with your Firebase config
   (See SETUP.md for step-by-step instructions)
   ═══════════════════════════════════════════════════════ */

var FIREBASE_CONFIG = {
  apiKey:            "YOUR_FIREBASE_API_KEY",
  authDomain:        "YOUR_PROJECT_ID.firebaseapp.com",
  projectId:         "YOUR_PROJECT_ID",
  storageBucket:     "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId:             "YOUR_APP_ID"
};

/* ── Collection names ── */
var COL = {
  users:   'epicUsers',
  records: 'epicRecords',
  pdfs:    'epicPDFs',
  targets: 'epicTargets',
  slots:   'epicSlots',
  drafts:  'epicDrafts'
};

var _db       = null;
var _storage  = null;
var _cloudOn  = false;

/* ═══════════════════════════════════════
   INIT FIREBASE
═══════════════════════════════════════ */
function initFirebase() {
  try {
    if (!FIREBASE_CONFIG.apiKey || FIREBASE_CONFIG.apiKey === 'YOUR_FIREBASE_API_KEY') {
      console.warn('[EPIC] Firebase not configured — running in local-only mode.');
      showCloudBanner(false);
      return false;
    }

    if (firebase.apps && firebase.apps.length) {
      /* Already initialized (e.g. hot reload) */
      _db      = firebase.firestore();
      _storage = firebase.storage();
    } else {
      firebase.initializeApp(FIREBASE_CONFIG);
      _db      = firebase.firestore();
      _storage = firebase.storage();
    }

    /* Enable offline persistence so the app works without internet */
    _db.enablePersistence({ synchronizeTabs: true })
      .then(function() { console.log('[EPIC] Offline persistence enabled ✓'); })
      .catch(function(err) {
        if (err.code === 'failed-precondition') {
          console.warn('[EPIC] Multiple tabs — offline persistence disabled for this tab.');
        } else if (err.code === 'unimplemented') {
          console.warn('[EPIC] Browser does not support offline persistence.');
        }
      });

    _cloudOn = true;
    showCloudBanner(true);
    console.log('[EPIC] Firebase ready ✓ | Project:', FIREBASE_CONFIG.projectId);
    return true;
  } catch (e) {
    console.error('[EPIC] Firebase init error:', e);
    showCloudBanner(false);
    return false;
  }
}

function showCloudBanner(on) {
  var b = document.getElementById('cloud-status-banner');
  if (!b) return;
  if (on) {
    b.textContent = '☁ Cloud sync active';
    b.style.background = 'rgba(34,197,94,0.15)';
    b.style.color       = '#22c55e';
    b.style.borderColor = 'rgba(34,197,94,0.3)';
  } else {
    b.textContent = '💾 Local mode — configure Firebase for cloud sync';
    b.style.background = 'rgba(245,158,11,0.1)';
    b.style.color       = '#f59e0b';
    b.style.borderColor = 'rgba(245,158,11,0.3)';
  }
  b.style.display = 'block';
  setTimeout(function(){ b.style.opacity='0'; }, 5000);
  setTimeout(function(){ b.style.display='none'; b.style.opacity='1'; }, 5500);
}

/* ═══════════════════════════════════════
   IMAGE COMPRESSION HELPER
   Compress images before upload to save storage
═══════════════════════════════════════ */
function compressImage(base64, maxWidth, maxHeight, quality) {
  maxWidth  = maxWidth  || 1920;
  maxHeight = maxHeight || 1080;
  quality   = quality   || 0.82;

  return new Promise(function(resolve) {
    var img = new Image();
    img.onload = function() {
      var w = img.width, h = img.height;
      if (w > maxWidth)  { h = Math.round(h * maxWidth / w);  w = maxWidth; }
      if (h > maxHeight) { w = Math.round(w * maxHeight / h); h = maxHeight; }

      var canvas = document.createElement('canvas');
      canvas.width  = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = function() { resolve(base64); }; /* fallback: return original */
    img.src = base64;
  });
}

/* ═══════════════════════════════════════
   FIREBASEDB — Public API
   All methods are async Promises.
   Falls back to localStorage when !_cloudOn.
═══════════════════════════════════════ */
window.FirebaseDB = {

  isCloud: function() { return _cloudOn; },

  /* ── USERS ── */
  getUsers: function() {
    if (!_cloudOn) return Promise.resolve(null); /* null → caller uses localStorage */
    return _db.collection(COL.users).get().then(function(snap) {
      return snap.docs.map(function(d) {
        return Object.assign({ _docId: d.id }, d.data());
      });
    });
  },

  saveUser: function(user) {
    if (!_cloudOn) return Promise.resolve(null);
    var _docId = user._docId;
    var data   = Object.assign({}, user);
    delete data._docId;
    if (_docId) {
      return _db.collection(COL.users).doc(_docId).set(data).then(function() { return _docId; });
    }
    return _db.collection(COL.users).add(data).then(function(ref) { return ref.id; });
  },

  saveAllUsers: function(usersArr) {
    if (!_cloudOn) return Promise.resolve(null);
    var batch = _db.batch();
    usersArr.forEach(function(user) {
      var data = Object.assign({}, user);
      var docId = data._docId;
      delete data._docId;
      var ref = docId
        ? _db.collection(COL.users).doc(docId)
        : _db.collection(COL.users).doc(); /* auto-id for new */
      batch.set(ref, data, { merge: true });
    });
    return batch.commit();
  },

  deleteUser: function(docId) {
    if (!_cloudOn) return Promise.resolve();
    return _db.collection(COL.users).doc(docId).delete();
  },

  /* ── RECORDS ── */
  getRecords: function() {
    if (!_cloudOn) return Promise.resolve(null);
    return _db.collection(COL.records)
      .orderBy('savedAt', 'desc')
      .get()
      .then(function(snap) {
        return snap.docs.map(function(d) {
          return Object.assign({ _docId: d.id }, d.data());
        });
      });
  },

  saveRecord: function(record) {
    if (!_cloudOn) return Promise.resolve(null);
    var data  = Object.assign({}, record);
    var docId = data._docId;
    delete data._docId;

    if (docId) {
      return _db.collection(COL.records).doc(docId).set(data, { merge: true })
        .then(function() { return docId; });
    }
    return _db.collection(COL.records).add(data)
      .then(function(ref) { return ref.id; });
  },

  deleteRecord: function(docId) {
    if (!_cloudOn) return Promise.resolve();
    return _db.collection(COL.records).doc(docId).delete();
  },

  /* ── PDFs ── */
  getPDFs: function() {
    if (!_cloudOn) return Promise.resolve(null);
    return _db.collection(COL.pdfs)
      .orderBy('at', 'desc')
      .get()
      .then(function(snap) {
        return snap.docs.map(function(d) {
          return Object.assign({ _docId: d.id }, d.data());
        });
      });
  },

  savePDFMeta: function(meta) {
    if (!_cloudOn) return Promise.resolve(null);
    var data = Object.assign({}, meta);
    delete data._docId;
    return _db.collection(COL.pdfs).add(data)
      .then(function(ref) { return ref.id; });
  },

  deletePDF: function(docId) {
    if (!_cloudOn) return Promise.resolve();
    return _db.collection(COL.pdfs).doc(docId).delete();
  },

  /* ── TARGETS ── */
  getTargets: function() {
    if (!_cloudOn) return Promise.resolve(null);
    return _db.collection(COL.targets).get().then(function(snap) {
      var result = {};
      snap.docs.forEach(function(d) { result[d.id] = d.data(); });
      return result;
    });
  },

  saveTarget: function(userId, targetData) {
    if (!_cloudOn) return Promise.resolve();
    return _db.collection(COL.targets).doc(String(userId)).set(targetData, { merge: true });
  },

  /* ── SLOTS ── */
  getSlots: function() {
    if (!_cloudOn) return Promise.resolve(null);
    return _db.collection(COL.slots).get().then(function(snap) {
      var result = {};
      snap.docs.forEach(function(d) { result[d.id] = d.data(); });
      return result;
    });
  },

  saveSlot: function(slotKey, data) {
    if (!_cloudOn) return Promise.resolve();
    return _db.collection(COL.slots).doc(String(slotKey)).set(data, { merge: true });
  },

  saveAllSlots: function(slotsObj) {
    if (!_cloudOn) return Promise.resolve();
    var batch = _db.batch();
    Object.keys(slotsObj).forEach(function(k) {
      var ref = _db.collection(COL.slots).doc(String(k));
      batch.set(ref, slotsObj[k], { merge: true });
    });
    return batch.commit();
  },

  /* ── DRAFTS (per user) ── */
  saveDraft: function(userId, draftData) {
    if (!_cloudOn) return Promise.resolve();
    return _db.collection(COL.drafts).doc(String(userId)).set({
      formData: draftData,
      savedAt:  Date.now()
    });
  },

  loadDraft: function(userId) {
    if (!_cloudOn) return Promise.resolve(null);
    return _db.collection(COL.drafts).doc(String(userId)).get()
      .then(function(doc) {
        return doc.exists ? doc.data().formData : null;
      });
  },

  clearDraft: function(userId) {
    if (!_cloudOn) return Promise.resolve();
    return _db.collection(COL.drafts).doc(String(userId)).delete();
  },

  /* ── STORAGE: Upload image ── */
  uploadImage: function(base64DataURL, storagePath) {
    if (!_cloudOn || !_storage) return Promise.resolve(null);
    return compressImage(base64DataURL, 1920, 1080, 0.82).then(function(compressed) {
      var ref      = _storage.ref(storagePath);
      var snapshot = ref.putString(compressed, 'data_url');
      return snapshot.then(function(snap) { return snap.ref.getDownloadURL(); });
    });
  },

  /* ── STORAGE: Upload PDF bytes ── */
  uploadPDF: function(base64str, filename) {
    if (!_cloudOn || !_storage) return Promise.resolve(null);
    try {
      var metadata = { contentType: 'application/pdf' };
      var ref      = _storage.ref('pdfs/' + filename);
      return ref.putString(base64str, 'base64', metadata)
        .then(function(snap) { return snap.ref.getDownloadURL(); });
    } catch(e) {
      console.error('[EPIC] PDF upload error:', e);
      return Promise.resolve(null);
    }
  },

  /* ── STORAGE: Upload images for a record ── */
  uploadRecordImages: function(imagesObj, recordId) {
    if (!_cloudOn || !_storage) return Promise.resolve({});
    var promises = {};
    Object.keys(imagesObj).forEach(function(key) {
      var path = 'records/' + recordId + '/' + key + '.jpg';
      promises[key] = window.FirebaseDB.uploadImage(imagesObj[key], path);
    });

    return Promise.all(
      Object.keys(promises).map(function(key) {
        return promises[key].then(function(url) { return { key: key, url: url }; });
      })
    ).then(function(results) {
      var urlMap = {};
      results.forEach(function(r) { if (r.url) urlMap[r.key] = r.url; });
      return urlMap;
    });
  }
};

/* ── Boot on DOM ready ── */
document.addEventListener('DOMContentLoaded', initFirebase);
