# ⚙️ Attendance Admin Panel

> **Teacher and administrator control center** for managing classes, generating QR codes, viewing reports, and analyzing attendance data.

[![React](https://img.shields.io/badge/React-18.x-61DAFB?logo=react)](https://reactjs.org/)
[![Material-UI](https://img.shields.io/badge/Material--UI-5.x-007FFF?logo=mui)](https://mui.com/)
[![Chart.js](https://img.shields.io/badge/Chart.js-4.x-FF6384?logo=chartdotjs)](https://www.chartjs.org/)

---

## 🎯 What This Does

This is the **command center** for teachers and administrators to manage the entire attendance system.

**Key Features:**
- 🎫 **Generate QR Codes** - Create time-limited codes for each class period
- 📊 **Real-time Dashboard** - See who's present/absent right now
- 📈 **Analytics & Reports** - Charts, trends, and insights
- 📥 **Export Data** - Download attendance as CSV/PDF
- 👥 **Student Management** - Add, edit, remove students
- 📅 **Class Scheduling** - Set up periods and timetables
- 🔔 **Send Notifications** - Alert students/parents about absences

---

## 🏗️ Tech Stack

- **React 18** - Component-based UI
- **Material-UI (MUI)** - Professional component library
- **Chart.js** - Interactive charts and graphs
- **React Router** - Multi-page navigation
- **Axios** - API communication
- **jsPDF** - PDF generation
- **date-fns** - Date formatting and manipulation

---

## 📁 Project Structure

```
attendance-admin-panel/
├── src/
│   ├── pages/
│   │   ├── Dashboard.jsx           # Main overview
│   │   ├── QRGenerator.jsx         # Generate QR codes
│   │   ├── Reports.jsx             # Attendance reports
│   │   ├── Students.jsx            # Student management
│   │   └── Analytics.jsx           # Charts and insights
│   ├── components/
│   │   ├── AttendanceTable.jsx     # Data table
│   │   ├── QRCodeDisplay.jsx       # Generated QR display
│   │   ├── ChartCard.jsx           # Chart wrapper
│   │   ├── ExportButton.jsx        # CSV/PDF export
│   │   └── Sidebar.jsx             # Navigation
│   ├── services/
│   │   ├── api.js                  # Backend API calls
│   │   └── exportService.js        # Export logic
│   ├── hooks/
│   │   ├── useAttendanceData.js
│   │   └── useAuth.js
│   ├── utils/
│   │   ├── chartConfig.js
│   │   └── dateHelpers.js
│   └── App.jsx
├── public/
├── package.json
└── README.md
```

---

## 🚀 Quick Start

### **1. Clone the Repository**
```bash
git clone git@github.com:YOUR-ORG/attendance-admin-panel.git
cd attendance-admin-panel
```

### **2. Install Dependencies**
```bash
npm install
```

### **3. Configure Environment**
Create a `.env.local` file:
```env
REACT_APP_API_URL=https://your-backend-api.run.app
REACT_APP_FIREBASE_API_KEY=your-firebase-key
REACT_APP_FIREBASE_PROJECT_ID=your-project-id
```

### **4. Run Development Server**
```bash
npm start
```

Visit `http://localhost:3001`

---

## 🎫 Generating QR Codes

### **Teacher Workflow:**
1. Login to admin panel
2. Navigate to **"Generate QR Code"**
3. Select:
   - Class (e.g., "Class 10A")
   - Subject (e.g., "Mathematics")
   - Period (e.g., "Period 3")
   - Expiry time (default: 5 minutes)
4. Click **"Generate"**
5. **Display QR code** on projector/smartboard

### **Behind the Scenes:**
```javascript
// In QRGenerator.jsx
const handleGenerate = async () => {
  const response = await api.post('/qr/generate', {
    classId: selectedClass,
    subject: selectedSubject,
    period: selectedPeriod,
    expiryMinutes: 5
  });
  
  setQRCodeData(response.data.qrCode);
  setQRCodeExpiry(response.data.expiresAt);
};
```

The backend creates a **time-limited token** embedded in the QR code. After 5 minutes, the code becomes invalid, preventing students from sharing screenshots.

---

## 📊 Analytics Dashboard

### **Key Metrics Displayed:**
- **Today's Attendance Rate** - Real-time percentage
- **Weekly Trend** - Line chart showing attendance over time
- **Top Performers** - Students with 100% attendance
- **Frequent Absentees** - Students needing attention
- **Class Comparison** - Bar chart comparing classes

### **Example Chart:**
```javascript
// In Analytics.jsx
import { Line } from 'react-chartjs-2';

const data = {
  labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  datasets: [{
    label: 'Attendance %',
    data: [92, 88, 95, 90, 93],
    borderColor: '#3B82F6',
    tension: 0.4
  }]
};

<Line data={data} options={chartOptions} />
```

---

## 📥 Exporting Reports

### **Export Formats:**
1. **CSV** - Open in Excel for further analysis
2. **PDF** - Print-ready reports with charts
3. **JSON** - For integration with other systems

### **Export Options:**
```javascript
// In ExportButton.jsx
const handleExport = async (format) => {
  if (format === 'csv') {
    const csv = convertToCSV(attendanceData);
    downloadFile(csv, 'attendance-report.csv');
  } else if (format === 'pdf') {
    const pdf = generatePDF(attendanceData);
    pdf.save('attendance-report.pdf');
  }
};
```

**PDF includes:**
- School logo and header
- Date range
- Attendance table
- Summary statistics
- Charts and visualizations

---

## 👥 Student Management

### **Actions Available:**
- ➕ **Add New Student** - Bulk upload via CSV or manual entry
- ✏️ **Edit Student** - Update name, email, parent contacts
- 🗑️ **Remove Student** - Soft delete (preserves history)
- 🔍 **Search & Filter** - Find students by name, class, ID

### **Bulk Upload:**
```csv
name,email,class,parentEmail,parentPhone
John Smith,john@school.com,10A,parent@email.com,555-1234
Emily Davis,emily@school.com,10A,parent2@email.com,555-5678
```

Upload this CSV, and all students are created automatically!

---

## 🔔 Sending Notifications

### **Notification Types:**
1. **Absence Alert** - "Your child was absent from Math class today"
2. **Weekly Summary** - "Your child attended 4/5 classes this week"
3. **Reminder** - "Class starts in 15 minutes"

```javascript
// In Reports.jsx
const sendAbsenceNotifications = async () => {
  const absentStudents = attendanceData.filter(s => !s.present);
  
  for (const student of absentStudents) {
    await api.post('/notifications/send', {
      to: student.parentEmail,
      type: 'absence',
      classInfo: {
        subject: 'Mathematics',
        date: new Date().toISOString()
      }
    });
  }
  
  showSuccess(`Sent ${absentStudents.length} notifications`);
};
```

---

## 🎨 Customization

### **Change Dashboard Theme**
Edit `src/theme.js`:
```javascript
import { createTheme } from '@mui/material/styles';

const theme = createTheme({
  palette: {
    primary: { main: '#3B82F6' },
    secondary: { main: '#10B981' },
  },
  typography: {
    fontFamily: 'Inter, Arial, sans-serif',
  },
});
```

### **Customize Charts**
Edit `src/utils/chartConfig.js`:
```javascript
export const defaultChartOptions = {
  responsive: true,
  plugins: {
    legend: { display: true },
    title: { display: false },
  },
  scales: {
    y: { beginAtZero: true }
  }
};
```

---

## 🚀 Deployment

### **Deploy to Vercel**
```bash
npm run build
vercel --prod
```

### **Deploy to Netlify**
```bash
npm run build
netlify deploy --prod --dir=build
```

### **Environment Variables**
Add these in your deployment platform:
- `REACT_APP_API_URL`
- `REACT_APP_FIREBASE_API_KEY`
- `REACT_APP_FIREBASE_PROJECT_ID`

---

## 🔒 Security

### **Role-Based Access:**
- **Admin** - Full access to all features
- **Teacher** - Limited to their own classes
- **View-Only** - Reports only, no editing

```javascript
// In useAuth.js
export const useAuth = () => {
  const checkPermission = (requiredRole) => {
    const userRole = getCurrentUserRole();
    return hasPermission(userRole, requiredRole);
  };
  
  return { checkPermission };
};
```

---

## 🧪 Testing

```bash
# Run unit tests
npm test

# Run tests with coverage
npm run test:coverage

# E2E tests with Cypress
npm run test:e2e
```

---

## 🤝 Contributing

See the [Organization Contributing Guidelines](https://github.com/YOUR-ORG/.github/blob/main/CONTRIBUTING.md)

---

**🔗 Related Repositories:**
- [Backend API](https://github.com/YOUR-ORG/attendance-server-api)
- [Smartboard Web](https://github.com/YOUR-ORG/attendance-smartboard-web)
- [Mobile App](https://github.com/YOUR-ORG/attendance-mobile-app)
