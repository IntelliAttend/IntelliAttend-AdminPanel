# Database Documentation - PostgreSQL

## Overview

IntelliAttend uses **PostgreSQL 16+** as its primary database. This document covers all tables, schemas, indexes, and data access patterns.

---

## Technology Stack

- **Database:** PostgreSQL 16+
- **Driver:** `asyncpg` (Python async)
- **ORM:** SQLAlchemy 2.0 (asyncio extension)
- **Migrations:** Alembic
- **Data Access:** Repository Pattern (see `/backend/app/repositories/`)

---

## Tables

### 1. `users`

**Purpose:** Stores all user accounts (students, faculty, admins)

**Primary Key:** `uid` (Firebase Auth UID)

**Schema:**
```sql
CREATE TABLE users (
    uid VARCHAR(128) PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('student', 'faculty', 'admin')),
    phone_number VARCHAR(20),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Indexes:**
- `idx_users_email` on `email`
- `idx_users_role` on `role`
- `idx_users_email_role` on `email, role`

**Access Patterns:**
- Get user by email and role
- Get user by UID
- Authentication queries

---

### 2. `students`

**Purpose:** Extended student information

**Primary Key:** `roll_number`

**Schema:**
```sql
CREATE TABLE students (
    roll_number VARCHAR(20) PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    section_id VARCHAR(20) REFERENCES sections(id),
    class_id VARCHAR(20),
    department VARCHAR(100),
    year INTEGER,
    phone_number VARCHAR(20),
    emergency_contact JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'graduated'))
);
```

**Indexes:**
- `idx_students_email` on `email`
- `idx_students_section_id` on `section_id`
- `idx_students_section_status` on `section_id, status`

**Access Patterns:**
- Get student by roll number
- Get students by section
- Resolve roll number to email

---

### 3. `sessions`

**Purpose:** Attendance session records

**Primary Key:** Auto-generated UUID

**Schema:**
```sql
CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    faculty_id VARCHAR(128) NOT NULL REFERENCES users(uid),
    faculty_name VARCHAR(255) NOT NULL,
    course_id VARCHAR(50),
    course_name VARCHAR(255),
    section_id VARCHAR(20),
    class_id VARCHAR(20),
    room_id VARCHAR(50) REFERENCES rooms(room_id),
    slot_id VARCHAR(50),
    status VARCHAR(20) NOT NULL CHECK (status IN ('active', 'ended', 'cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    started_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,
    expected_location JSONB,
    calibration_mode BOOLEAN DEFAULT FALSE,
    total_students_present INTEGER DEFAULT 0,
    total_students_enrolled INTEGER DEFAULT 0
);
```

**Indexes:**
- `idx_sessions_faculty_created` on `faculty_id, created_at DESC`
- `idx_sessions_section_created` on `section_id, created_at DESC`
- `idx_sessions_status_created` on `status, created_at DESC`
- `idx_sessions_faculty_status` on `faculty_id, status`

**Access Patterns:**
- Get active sessions by faculty
- Get sessions by section
- Historical session queries

---

### 4. `active_sessions`

**Purpose:** Real-time active sessions with QR tokens

**Primary Key:** `session_id` (matches `sessions` table)

**Schema:**
```sql
CREATE TABLE active_sessions (
    session_id UUID PRIMARY KEY REFERENCES sessions(id),
    faculty_id VARCHAR(128) NOT NULL,
    room_id VARCHAR(50),
    current_token JSONB,
    status VARCHAR(20) NOT NULL CHECK (status IN ('active', 'expired')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_rotation_at TIMESTAMPTZ,
    rotation_count INTEGER DEFAULT 0
);
```

**Indexes:**
- `idx_active_sessions_faculty_id` on `faculty_id`
- `idx_active_sessions_status` on `status`

**Access Patterns:**
- Get active session by ID
- Get all active sessions (for scheduler)
- Token rotation queries

---

### 5. `student_attendance`

**Purpose:** Individual attendance records

**Primary Key:** Auto-generated UUID

**Schema:**
```sql
CREATE TABLE student_attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id VARCHAR(20) NOT NULL REFERENCES students(roll_number),
    session_id UUID NOT NULL REFERENCES sessions(id),
    status VARCHAR(20) NOT NULL CHECK (status IN ('present', 'suspicious', 'rejected')),
    trust_score INTEGER CHECK (trust_score >= 0 AND trust_score <= 100),
    trust_breakdown JSONB,
    trust_flags TEXT[],
    marked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    location_metadata JSONB,
    UNIQUE (student_id, session_id)
);
```

**Indexes:**
- `idx_attendance_student_session` on `student_id, session_id` (UNIQUE)
- `idx_attendance_session_marked` on `session_id, marked_at DESC`
- `idx_attendance_student_marked` on `student_id, marked_at DESC`
- `idx_attendance_status` on `status`

**Access Patterns:**
- Check duplicate attendance
- Get session attendance list
- Get student attendance history

---

### 6. `device_bindings`

**Purpose:** Student device registration (BYOD security)

**Primary Key:** `student_id`

**Schema:**
```sql
CREATE TABLE device_bindings (
    student_id VARCHAR(20) PRIMARY KEY REFERENCES students(roll_number),
    device_fingerprint_hash VARCHAR(64) NOT NULL,
    device_info JSONB,
    registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending_approval', 'suspended')),
    pending_device_hash VARCHAR(64),
    change_requested_at TIMESTAMPTZ
);
```

**Indexes:**
- `idx_device_bindings_status` on `status`

**Access Patterns:**
- Get device binding by student ID
- Verify device fingerprint
- List pending device changes

---

### 7. `rooms`

**Purpose:** Classroom/location information

**Primary Key:** `room_id`

**Schema:**
```sql
CREATE TABLE rooms (
    room_id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    building VARCHAR(100),
    floor INTEGER,
    capacity INTEGER,
    location JSONB,
    infrastructure JSONB,
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'maintenance', 'disabled'))
);
```

**Indexes:**
- `idx_rooms_building` on `building`
- `idx_rooms_status` on `status`

---

### 8. `security_audit_log`

**Purpose:** Security events and audit trail

**Primary Key:** Auto-generated UUID

**Schema:**
```sql
CREATE TABLE security_audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type VARCHAR(100) NOT NULL,
    student_id VARCHAR(20),
    session_id UUID,
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('INFO', 'WARNING', 'CRITICAL')),
    metadata JSONB,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ip_address VARCHAR(45)
);
```

**Indexes:**
- `idx_audit_student_timestamp` on `student_id, timestamp DESC`
- `idx_audit_severity_timestamp` on `severity, timestamp DESC`
- `idx_audit_event_type_timestamp` on `event_type, timestamp DESC`

---

## Data Access Pattern

### Repository Layer

All database access goes through repository classes:

```python
user_repo = UserRepository()
user = await user_repo.get_by_id(user_id)
```

**Repository Classes:**
- `BaseRepository` - Generic CRUD operations
- `UserRepository` - User queries
- `StudentRepository` - Student queries
- `SessionRepository` - Session management
- `AttendanceRepository` - Attendance records
- `DeviceRepository` - Device bindings

See `/backend/app/repositories/` for implementations.

---

## Data Retention Policies

| Table | Retention | Notes |
|-------|-----------|-------|
| `users` | Indefinite | Archived on graduation |
| `students` | Indefinite | Marked as graduated |
| `sessions` | 2 years | Historical analysis |
| `student_attendance` | 2 years | Compliance requirement |
| `security_audit_log` | 1 year | Security compliance |
| `active_sessions` | Auto-cleanup | Expired after 24 hours |

---

## Performance Optimization

### Best Practices

1. **Batch Operations:** Use `INSERT ... ON CONFLICT` for upserts
2. **Query Optimization:** Create composite indexes for common queries
3. **Denormalization:** Use JSONB columns for flexible metadata
4. **Pagination:** Use `LIMIT`/`OFFSET` or keyset pagination for large result sets
5. **Connection Pooling:** Use asyncpg connection pool

### Monitoring

```python
import time
start = time.time()
result = await repo.find_many(filters)
duration = time.time() - start
if duration > 1.0:
    logger.warning(f"Slow query: {duration:.2f}s")
```

---

## Backup & Recovery

**Automated Backups:** Configured via `pg_dump` / cron or managed PostgreSQL service  
**Frequency:** Daily  
**Retention:** 30 days  

**Manual Backup:**
```bash
pg_dump intelliattend > backup_$(date +%Y%m%d).sql
```

**Restore:**
```bash
psql intelliattend < backup_20260101.sql
```

---

## Troubleshooting

### Common Issues

**Issue:** Connection refused  
**Solution:** Ensure PostgreSQL is running and `DATABASE_URL` is correct

**Issue:** Migration conflicts  
**Solution:** Run `alembic upgrade head` or `alembic stamp head`

**Issue:** Slow queries  
**Solution:** Add indexes, analyze query plans with `EXPLAIN ANALYZE`

---

## Contact

For database questions: See `/docs/CONTRIBUTING.md`
