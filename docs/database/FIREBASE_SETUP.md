# Firebase Auth Setup Guide

## 🔥 Quick Setup

IntelliAttend uses **Firebase only for Authentication**. All data is stored in PostgreSQL.

---

## 📋 Prerequisites

- Google/Gmail account
- Firebase project (free tier is sufficient for development)

---

## 🚀 Step-by-Step Setup

### 1. Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Click **"Add project"**
3. Enter project name: `intelliattend` (or your preferred name)
4. Accept terms and click **"Continue"**
5. Disable Google Analytics (optional for development)
6. Click **"Create project"**

### 2. Enable Authentication

1. In Firebase Console, navigate to **"Authentication"** (left sidebar)
2. Click **"Get started"**
3. Enable **"Email/Password"** and/or **"Google"** sign-in methods
4. Configure authorized domains (if needed)

### 3. Generate Service Account Key

1. Go to **Project Settings** ⚙️ (top left, next to "Project Overview")
2. Navigate to **"Service accounts"** tab
3. Click **"Generate new private key"**
4. Click **"Generate key"** (JSON file will download)
5. **Important**: Keep this file secure! It provides admin access for token verification.

### 4. Configure Backend

1. **Rename** the downloaded key to `serviceAccountKey.json`
2. **Move** it to your backend directory:
   ```bash
   mv ~/Downloads/intelliattend-*.json /path/to/IntelliAttend/backend/serviceAccountKey.json
   ```

3. **Set environment variable** in `backend/.env`:
   ```bash
   GOOGLE_APPLICATION_CREDENTIALS=serviceAccountKey.json
   FIREBASE_PROJECT_ID=your-project-id  # From Firebase Console
   ```

### 5. Verify Setup

```bash
cd backend
python -c "from app.core.firebase import initialize_firebase; initialize_firebase()"
```

Expected output:
```
Firebase Admin SDK initialized successfully
```

---

## 📱 Mobile App Configuration

### Android (Firebase Auth Config)

1. In Firebase Console, click **"Add app"** → **Android**
2. Enter package name: `com.intelliattend.app`
3. Download `google-services.json`
4. Place in: `mobile-app/app/google-services.json`
5. The build system will handle the rest!

---

## ✅ Verification Checklist

- [ ] Firebase project created
- [ ] Authentication sign-in methods configured
- [ ] Service account key downloaded and placed
- [ ] Environment variables configured
- [ ] Backend can verify Firebase ID tokens

---

## 🔍 Testing Connection

### Backend Test
```bash
cd backend
python -m pytest tests/unit/test_firebase_auth.py -v
```

---

## 🆘 Troubleshooting

### "Firebase not initialized"
**Solution**: Verify `GOOGLE_APPLICATION_CREDENTIALS` path is correct

### "Permission denied"
**Solution**: Regenerate service account key with proper permissions

### Mobile app connection issues
**Solution**: Verify `google-services.json` package name matches your app

---

## 📚 Resources

- [Firebase Authentication Documentation](https://firebase.google.com/docs/auth)
- [Python Admin SDK](https://firebase.google.com/docs/admin/setup)
- [Android SDK Setup](https://firebase.google.com/docs/android/setup)

---

## 💡 Tips

- Firebase Auth handles token generation, refresh, and revocation automatically
- Backend verifies ID tokens using Admin SDK — no Firestore needed
- User metadata (roles, profiles) is stored in PostgreSQL, not Firebase

---

**Setup Time**: ~10 minutes  
**Cost**: $0 (free tier for development)  
**Note**: This is for Authentication ONLY — database is PostgreSQL
