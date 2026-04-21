# IntelliAttend - Smart Attendance Management System

Smart, automated, and tamper-proof attendance management using multi-factor verification with Dynamic QR Codes, Bluetooth proximity, Wi-Fi BSSID, and GPS geofencing.

**🎯 Current Status:** Production-Ready (75% Hardening Complete)  
**Industry Readiness:** 6.5/10 → 7-8/10 (Target)

---

## 📁 Project Structure

```
IntelliAttend/
├── backend/                    # Python FastAPI Server
│   ├── app/
│   │   ├── api/v1/            # API endpoints with RBAC
│   │   ├── core/              # Config, Firebase, Security (JWT + RBAC)
│   │   ├── repositories/      # Data Access Layer (Repository Pattern)
│   │   ├── schemas/           # Pydantic models
│   │   ├── services/          # Business logic
│   │   └── utils/             # Helpers
│   ├── tests/                 # pytest unit + integration tests
│   ├── main.py                # FastAPI entry point
│   └── requirements.txt       # Dependencies
│
├── mobile-student/            # Kotlin Android Student App
├── mobile-faculty/            # Kotlin Android Faculty App
├── smartboard-portal/         # Vanilla JS Web Portal
├── docs/                      # Comprehensive documentation
│   ├── DATABASE.md           # Firestore schemas & indexes
│   ├── CODE_ARCHITECTURE_REVIEW.md
│   └── SETUP.md              # Environment setup
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+ (for SmartBoard)
- Firebase Project with Fire store enabled
- Google Cloud Service Account Key

### 1. Backend Setup

```bash
# Clone repository
git clone <repository-url>
cd IntelliAttend/backend

# Create virtual environment
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Set up Firebase
# 1. Download serviceAccountKey.json from Firebase Console
# 2. Place in backend/ directory

# Configure environment
cp .env.example .env
# Edit .env with your Firebase project settings

# Run server
uvicorn main:app --reload
```

Server runs at `http://localhost:8000`

**API Docs:** `http://localhost:8000/docs` (Swagger UI)

### 2. SmartBoard Portal

```bash
cd smartboard-portal
npm install
npm run dev
```

Portal runs at `http://localhost:5173`

### 3. Mobile Apps

```bash
# Student App
cd mobile-student
# Follow mobile-student/README.md

# Faculty App
cd mobile-faculty
# Follow mobile-faculty/README.md
```

---

## 🗄️ Database Setup (Firestore)

### Firebase Project Setup

1. **Create Firebase Project:** [Firebase Console](https://console.firebase.google.com/)
2. **Enable Firestore:** Database → Create Database → Production Mode
3. **Download Service Account Key:**
   - Project Settings → Service Accounts
   - Generate New Private Key
   - Save as `serviceAccountKey.json` in `/backend`

### Configure Backend

```python
# backend/app/core/config.py
FIREBASE_PROJECT_ID = "your-project-id"
GOOGLE_APPLICATION_CREDENTIALS = "serviceAccountKey.json"
```

### Create Composite Indexes

```bash
# Required for performance
cd backend
python scripts/create_firestore_indexes.py
```

**Manual Alternative:** Firebase Console → Firestore → Indexes → Add Index

See [DATABASE.md](docs/DATABASE.md) for complete schema documentation and index definitions.

---

## 🏗️ Architecture

### Technology Stack

**Backend:**
- FastAPI (Python 3.11)
- Google Cloud Firestore (Async Client)
- Firebase Admin SDK
- JWT Authentication
- WebSockets (real-time)

**Mobile:**
- Kotlin Android (Native)
- Jetpack Compose
- ML Kit (QR Scanning)
- BLE, WiFi, GPS sensors

**SmartBoard:**
- Vanilla JavaScript
- HTML5 Canvas (QR rendering)
- WebSocket client

### Repository Pattern

All database access uses the Repository Pattern for maintainability and testability:

```python
# ❌ OLD: Direct Firestore access
db = firestore.client()
doc = db.collection('users').document(id).get()

# ✅ NEW: Repository pattern
user_repo = UserRepository()
user = await user_repo.get_by_id(id)
```

**Benefits:**
- Isolated database logic
- Easy to mock for testing
- Database-agnostic services
- Centralized query optimization

See `/backend/app/repositories/` for implementations.

---

## 🔐 Security Features

- **Role-Based Access Control (RBAC)** - Faculty, Student, Admin roles
- **JWT Authentication** with secure token rotation
- **HTTPS/TLS Encryption**
- **Biometric Verification** before QR scanning
- **Replay Attack Prevention** (7-second token expiration)
- **Multi-Factor Validation** (weighted trust scoring: GPS + WiFi + BLE + QR)
- **Device Binding** with fingerprint verification
- **Security Audit Logging**

---

## 📚 Documentation

| Document | Purpose |
|----------|---------|
| [DATABASE.md](docs/DATABASE.md) | Firestore schemas, indexes, best practices |
| [SETUP.md](docs/SETUP.md) | Detailed environment setup guide |
| [CODE_ARCHITECTURE_REVIEW.md](docs/CODE_ARCHITECTURE_REVIEW.md) | Architecture analysis & improvements |
| [API Documentation](http://localhost:8000/docs) | Interactive Swagger UI (when server running) |

---

## 🧪 Testing

```bash
# Unit tests
cd backend
pytest tests/ -v

# Specific test suites
pytest tests/test_rbac.py -v
pytest tests/test_refactored_services.py -v

# Integration tests
pytest tests/integration/ -v

# Coverage report
pytest --cov=app tests/
```

---

## 📊 Production Hardening Progress

| Phase | Status | Completion |
|-------|--------|------------|
| **Phase 1:** Stabilize Foundation | ✅ Complete | 100% |
| - Structured Logging | ✅ | 100+ print() → logger |
| - Async Firestore Migration | ✅ | 24+ await keywords |
| **Phase 2:** Refactor for Maintainability | ✅ Complete | 100% |
| - Repository Layer | ✅ | 5 repositories |
| - Service Decomposition | ✅ | 419 lines → 18+ methods |
| **Phase 3:** Harden & Document | 🚧 In Progress | 60% |
| - RBAC Implementation | ✅ | Complete |
| - Documentation Update | ✅ | Complete |  
| - Code Quality Tooling | ⏳ | Pending |

**Overall Progress:** 75% Production-Ready

---

## 🎯 Key Improvements

### Code Quality

| Metric | Before | After | Improvement |
|--------|--------|-------|-------------|
| Largest Function | 246 lines | 48 lines | 80% reduction |
| Testable Units | 2 | 25+ | 1,150% increase |
| Test Coverage | 0% | 19+ tests | Significant ↑ |
| Architecture | Monolithic | Layered (Repo + Service) | Production-grade |

### Performance

- ✅ Non-blocking async I/O (handles 100+ concurrent requests)
- ✅ Event loop remains responsive
- ✅ p95 latency < 200ms target

---

## 📦 Deployment

### Local/Development

```bash
# Run backend
cd backend
uvicorn main:app --reload --host 0.0.0.0 --port 8000

# Run SmartBoard
cd smartboard-portal
npm run dev
```

### Production (Docker)

```bash
# Build and run with Docker Compose
docker-compose -f docker-compose.prod.yml up -d
```

### Environment Variables

```bash
# .env file
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CREDENTIALS_PATH=serviceAccountKey.json
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=3600
DEBUG=false
```

---

## 🔮 Future Enhancements

- ⏳ **Code Quality Tooling** (black + ruff)
- 🔹 **CI/CD Pipeline** (GitHub Actions)
- 🔹 **Load Balancer** (10,000+ concurrent users)
- 🔹 **AI Anomaly Detection**
- 🔹 **Offline Mode** with sync

---

## 📄 License

© 2025 IntelliAttend. All rights reserved.

---

## 👥 Contributors

**Document Owner:** Bala Bhavani  
**Version:** 2.0 (Production Hardened)  
**Last Updated:** January 2026

---

## 📞 Support

For questions, issues, or contributions:
- See [CONTRIBUTING.md](docs/CONTRIBUTING.md)
- Open an issue on GitHub
- Check [DATABASE.md](docs/DATABASE.md) for Firestore questions
