# User Stories: IntelliAttend Admin Panel & Mobile App

## Epic 1: The Professor's Workflow (Zero-Trust)
*Focus: Security, presence verification, and academic planning.*

### Mobile App (Tactical & Security)
| User Story | Description | Acceptance Criteria |
| :--- | :--- | :--- |
| **Mobile Class Selection** | As a Professor, I want a "Select Class" screen on my app... | List of assigned cohorts is shown; "Smart Scheduling" prioritizes current time slots. |
| **Mobile Authentication** | As a Professor, I want to authenticate via biometrics... | Session start is blocked unless FaceID/Fingerprint is verified. |
| **Mobile Session Trigger** | As a Professor, I want to tap "Start SmartBoard" on my mobile app... | SmartBoard projector wakes up and begins QR loop instantly for the selected class. |
| **Mobile Live Tracking** | As a Professor, I want to see the real-time "Present" counter on my phone... | Live counter updates on mobile as students scan the SmartBoard. |
| **Mobile Override** | As a Professor, I want to manually mark a student present on my app... | Secure search and toggle on mobile; log tagged as `mobile_manual_override`. |

### Web Admin Panel (Planning & Review)
| User Story | Description | Acceptance Criteria |
| :--- | :--- | :--- |
| **Web Class Switching** | As a Professor, I want a master dropdown to switch between my classes on the web... | Selecting a class (e.g., "Sec-A DS") instantly updates all dashboard data. |
| **Next-Class Planning** | As a Professor, I want a "Class Notes" section on my web dashboard... | Private, persistent text area for each subject/section. |
| **Trend Analytics** | As a Professor, I want to view historical attendance graphs (Recharts)... | Visualized data showing attendance spikes/dips over the semester. |
| **Targeted Defaulter List** | As a Professor, I want to see students in the currently selected class below 75%... | Auto-filtered list of "at-risk" students in the selected subject. |

---

## Epic 2: The HOD's Departmental Management (Strategic)
*Focus: Compliance and bulk operations.*

| User Story | Description | Acceptance Criteria |
| :--- | :--- | :--- |
| **Frictionless Onboarding** | As an HOD, I want to drag and drop Excel/CSV roster files... | System parses data and batch-creates hundreds of profiles in seconds. |
| **Defaulter Tracking** | As an HOD, I want an automated "Defaulters Dashboard"... | Department-wide view of all students < 75% with search/filter. |
| **TS ePass Integration** | As an HOD, I want to click "Export ERP Data"... | Generates `.xlsx` matching TS ePass schema without manual editing. |

---

## Epic 3: Super Admin & Security (System Control)
| User Story | Description | Acceptance Criteria |
| :--- | :--- | :--- |
| **Secure Access** | As a Super Admin, I want to restrict login to `@mrcet.ac.in` emails... | External emails are rejected; Google SSO enforcement. |
| **Role Assignment** | As a Super Admin, I want to manually grant "Professor" or "HOD" roles... | HOD cannot see Super Admin tools; Professor cannot see HOD analytics. |
