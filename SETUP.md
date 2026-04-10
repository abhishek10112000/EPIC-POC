# EPIC Cars — Setup Guide  v2.0

## What's New in v2

| Feature | Before | After |
|---------|--------|-------|
| Data storage | Browser localStorage (single device) | Firebase Firestore (all devices) |
| User management | Per-browser | Shared cloud — add once, works everywhere |
| Images | Lost on refresh | Persistent in Firebase Storage |
| PDFs | Device downloads only | Device download + cloud copy |
| Camera | File upload only | Direct camera capture + gallery upload |
| Offline | None | Full offline support (Firestore persistence) |
| Access | One browser only | Any browser, any device, anywhere |

---

## Quick Start — Firebase Cloud Setup

### Step 1 — Create a Firebase Project
1. Go to https://console.firebase.google.com
2. Click **Add project** → name it `epic-cars` → Continue
3. Disable Google Analytics (optional) → **Create project**

### Step 2 — Enable Firestore Database
1. In the left menu: **Build → Firestore Database**
2. Click **Create database**
3. Choose **Start in production mode** → select your region → Enable

### Step 3 — Enable Firebase Storage
1. In the left menu: **Build → Storage**
2. Click **Get started** → **Next** → **Done**

### Step 4 — Set Firestore Rules (Allow your team)
In **Firestore → Rules**, replace the content with:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```
> For internal team use only. Add proper auth rules for public-facing apps.

### Step 5 — Set Storage Rules
In **Storage → Rules**:
```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /{allPaths=**} {
      allow read, write: if true;
    }
  }
}
```

### Step 6 — Get Your Config
1. In Firebase console: click ⚙ gear → **Project settings**
2. Scroll to **Your apps** → click **</>** (Web) → Register app as `epic-cars`
3. Copy the firebaseConfig object

### Step 7 — Add Config to firebase.js
Open `firebase.js` and replace the FIREBASE_CONFIG block with your values.

### Step 8 — Done!
Open the app → you'll see a **"☁ Cloud sync active"** green banner.

---

## Hosting (Access from any device)

### Option A — Firebase Hosting (Free)
```bash
npm install -g firebase-tools
firebase login
firebase init hosting
firebase deploy
```
Your app will be live at `https://your-project.web.app`

### Option B — Netlify (Drag & Drop, Free)
1. Go to https://netlify.com
2. Drag your project folder → instant HTTPS URL

---

## Camera Feature
- Each image slot has **🖼 Gallery** and **📷 Camera** buttons
- Camera button requests permission and opens live preview
- Use **🔄 Flip** to switch front/back camera
- Press the white circle to capture

---

## Default Credentials

| Role  | Username | Password |
|-------|----------|----------|
| Admin | admin    | admin123 |
| Staff | staff1   | staff123 |

Change passwords after first login!

---

## Role Permissions

| Feature          | Admin    | Staff    |
|------------------|----------|----------|
| Fill & Edit Form | ✅       | ✅       |
| Generate PDF     | ✅       | ✅       |
| View Analytics   | ✅ All   | ✅ Own   |
| Delete Records   | ✅       | ❌       |
| Manage Users     | ✅       | ❌       |
