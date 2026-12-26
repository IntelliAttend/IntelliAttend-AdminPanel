import MockAdapter from 'axios-mock-adapter';
import apiClient from './apiClient';

const DEV = import.meta.env.DEV

if (DEV) {

// DEV ONLY (QE-003): this module is not imported by main.tsx, and the gate
// additionally requires a dev build (`import.meta.env.DEV` is statically
// false in production, eliminating the branch). The token is memory-only
// now (QE-001), so key off the dev-bypass user instead of localStorage.
const isMockUser =
  import.meta.env.DEV &&
  (localStorage.getItem('ia_admin_user')?.includes('mock-user') ?? false);

if (isMockUser) {
  const mock = new MockAdapter(apiClient, { delayResponse: 300 }); // 300ms realistic responsive delay

  // ── Departments ──────────────────────────────────────────────────
  const dummyDepartments = [
    { id: 'dept-cse', name: 'Computer Science & Engineering', code: 'CSE', head_of_department: 'Dr. Alan Turing', total_faculty: 42, total_students: 840 },
    { id: 'dept-aiml', name: 'Artificial Intelligence & Machine Learning', code: 'AIML', head_of_department: 'Dr. Geoffrey Hinton', total_faculty: 28, total_students: 520 },
    { id: 'dept-ece', name: 'Electronics & Communication Engineering', code: 'ECE', head_of_department: 'Dr. Claude Shannon', total_faculty: 34, total_students: 680 },
    { id: 'dept-eee', name: 'Electrical & Electronics Engineering', code: 'EEE', head_of_department: 'Dr. Nikola Tesla', total_faculty: 22, total_students: 440 },
    { id: 'dept-mech', name: 'Mechanical Engineering', code: 'MECH', head_of_department: 'Dr. James Watt', total_faculty: 30, total_students: 600 },
    { id: 'dept-civil', name: 'Civil Engineering', code: 'CIVIL', head_of_department: 'Dr. Arthur Casagrande', total_faculty: 20, total_students: 380 },
    { id: 'dept-it', name: 'Information Technology', code: 'IT', head_of_department: 'Dr. Tim Berners-Lee', total_faculty: 26, total_students: 510 },
    { id: 'dept-ds', name: 'Data Science & Analytics', code: 'DS', head_of_department: 'Dr. John Tukey', total_faculty: 24, total_students: 460 },
  ];

  mock.onGet('/api/v2/admin/departments').reply(200, dummyDepartments);

  // ── Dashboard Stats ─────────────────────────────────────────────
  mock.onGet('/api/v2/admin/dashboard/stats').reply(200, {
    total_students: 4430,
    total_faculty: 226,
    active_sessions: 38,
    today_sessions: 142,
    total_departments: 8,
    total_sections: 64,
    avg_attendance: 88.6,
    defaulters_count: 118
  });

  // ── Attendance Trends (last 14 days) ────────────────────────────
  mock.onGet(/\/api\/v2\/admin\/dashboard\/attendance-trends.*/).reply(200, Array.from({ length: 14 }).map((_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (13 - i));
    return {
      date: date.toISOString().split('T')[0],
      avg_pct: Math.round((84 + Math.sin(i * 0.8) * 6 + Math.random() * 4) * 10) / 10
    };
  }));

  // ── Sections ────────────────────────────────────────────────────
  const dummySections = [
    { id: 'sec-cse-1a', name: 'CSE_1A', department: 'CSE', department_id: 'dept-cse', student_count: 58, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-cse-1b', name: 'CSE_1B', department: 'CSE', department_id: 'dept-cse', student_count: 60, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-cse-2a', name: 'CSE_2A', department: 'CSE', department_id: 'dept-cse', student_count: 56, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-cse-2b', name: 'CSE_2B', department: 'CSE', department_id: 'dept-cse', student_count: 54, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-cse-3a', name: 'CSE_3A', department: 'CSE', department_id: 'dept-cse', student_count: 62, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-cse-4a', name: 'CSE_4A', department: 'CSE', department_id: 'dept-cse', student_count: 55, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-aiml-1a', name: 'AIML_1A', department: 'AIML', department_id: 'dept-aiml', student_count: 54, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-aiml-2a', name: 'AIML_2A', department: 'AIML', department_id: 'dept-aiml', student_count: 52, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-aiml-3a', name: 'AIML_3A', department: 'AIML', department_id: 'dept-aiml', student_count: 50, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-ece-1a', name: 'ECE_1A', department: 'ECE', department_id: 'dept-ece', student_count: 56, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-ece-2a', name: 'ECE_2A', department: 'ECE', department_id: 'dept-ece', student_count: 58, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-ece-3a', name: 'ECE_3A', department: 'ECE', department_id: 'dept-ece', student_count: 52, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-eee-1a', name: 'EEE_1A', department: 'EEE', department_id: 'dept-eee', student_count: 48, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-eee-2a', name: 'EEE_2A', department: 'EEE', department_id: 'dept-eee', student_count: 46, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-mech-1a', name: 'MECH_1A', department: 'MECH', department_id: 'dept-mech', student_count: 55, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-mech-2a', name: 'MECH_2A', department: 'MECH', department_id: 'dept-mech', student_count: 54, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-civil-1a', name: 'CIVIL_1A', department: 'CIVIL', department_id: 'dept-civil', student_count: 45, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-it-1a', name: 'IT_1A', department: 'IT', department_id: 'dept-it', student_count: 56, academic_year: '2026-27', semester: 'Fall' },
    { id: 'sec-ds-1a', name: 'DS_1A', department: 'DS', department_id: 'dept-ds', student_count: 50, academic_year: '2026-27', semester: 'Fall' },
  ];

  mock.onGet('/api/v2/admin/sections').reply(200, dummySections);

  // ── Faculties ───────────────────────────────────────────────────
  const dummyFaculty = [
    { id: 'fac-101', name: 'Dr. Alan Turing', email: 'alan.turing@univ.edu', employee_id: 'EMP-1001', department: 'CSE', department_id: 'dept-cse', designation: 'Professor & HOD', phone: '+91 9845012340', status: 'active' },
    { id: 'fac-102', name: 'Dr. Ada Lovelace', email: 'ada.lovelace@univ.edu', employee_id: 'EMP-1002', department: 'CSE', department_id: 'dept-cse', designation: 'Professor', phone: '+91 9845012341', status: 'active' },
    { id: 'fac-103', name: 'Dr. Geoffrey Hinton', email: 'geoffrey.hinton@univ.edu', employee_id: 'EMP-1003', department: 'AIML', department_id: 'dept-aiml', designation: 'Professor & HOD', phone: '+91 9845012342', status: 'active' },
    { id: 'fac-104', name: 'Dr. Yann LeCun', email: 'yann.lecun@univ.edu', employee_id: 'EMP-1004', department: 'AIML', department_id: 'dept-aiml', designation: 'Associate Professor', phone: '+91 9845012343', status: 'active' },
    { id: 'fac-105', name: 'Dr. Claude Shannon', email: 'claude.shannon@univ.edu', employee_id: 'EMP-1005', department: 'ECE', department_id: 'dept-ece', designation: 'Professor & HOD', phone: '+91 9845012344', status: 'active' },
    { id: 'fac-106', name: 'Dr. Andrew Ng', email: 'andrew.ng@univ.edu', employee_id: 'EMP-1006', department: 'AIML', department_id: 'dept-aiml', designation: 'Adjunct Professor', phone: '+91 9845012345', status: 'active' },
    { id: 'fac-107', name: 'Dr. Barbara Liskov', email: 'barbara.liskov@univ.edu', employee_id: 'EMP-1007', department: 'CSE', department_id: 'dept-cse', designation: 'Associate Professor', phone: '+91 9845012346', status: 'active' },
    { id: 'fac-108', name: 'Dr. Donald Knuth', email: 'donald.knuth@univ.edu', employee_id: 'EMP-1008', department: 'CSE', department_id: 'dept-cse', designation: 'Professor Emeritus', phone: '+91 9845012347', status: 'active' },
    { id: 'fac-109', name: 'Dr. Grace Hopper', email: 'grace.hopper@univ.edu', employee_id: 'EMP-1009', department: 'IT', department_id: 'dept-it', designation: 'Associate Professor', phone: '+91 9845012348', status: 'active' },
    { id: 'fac-110', name: 'Dr. Nikola Tesla', email: 'nikola.tesla@univ.edu', employee_id: 'EMP-1010', department: 'EEE', department_id: 'dept-eee', designation: 'Professor & HOD', phone: '+91 9845012349', status: 'active' },
    { id: 'fac-111', name: 'Dr. James Watt', email: 'james.watt@univ.edu', employee_id: 'EMP-1011', department: 'MECH', department_id: 'dept-mech', designation: 'Professor & HOD', phone: '+91 9845012350', status: 'active' },
    { id: 'fac-112', name: 'Dr. Arthur Casagrande', email: 'arthur.casagrande@univ.edu', employee_id: 'EMP-1012', department: 'CIVIL', department_id: 'dept-civil', designation: 'Professor & HOD', phone: '+91 9845012351', status: 'active' },
    { id: 'fac-113', name: 'Prof. Linus Torvalds', email: 'linus.torvalds@univ.edu', employee_id: 'EMP-1013', department: 'CSE', department_id: 'dept-cse', designation: 'Assistant Professor', phone: '+91 9845012352', status: 'active' },
    { id: 'fac-114', name: 'Dr. Margaret Hamilton', email: 'margaret.hamilton@univ.edu', employee_id: 'EMP-1014', department: 'CSE', department_id: 'dept-cse', designation: 'Associate Professor', phone: '+91 9845012353', status: 'active' },
    { id: 'fac-115', name: 'Dr. Fei-Fei Li', email: 'feifei.li@univ.edu', employee_id: 'EMP-1015', department: 'AIML', department_id: 'dept-aiml', designation: 'Associate Professor', phone: '+91 9845012354', status: 'active' }
  ];

  mock.onGet(/\/api\/v2\/admin\/faculties.*/).reply(200, dummyFaculty);
  mock.onGet('/api/v2/admin/faculty').reply(200, dummyFaculty);

  // ── Students ────────────────────────────────────────────────────
  const dummyStudents = [
    { id: 'stu-001', student_id: '23N31A6601', roll_number: '23N31A6601', name: 'Aarav Sharma', full_name: 'Aarav Sharma', email: 'aarav.sharma@student.edu', department: 'AIML', department_id: 'dept-aiml', section: '1A', section_id: 'sec-aiml-1a', year: 1, status: 'active' },
    { id: 'stu-002', student_id: '23N31A6602', roll_number: '23N31A6602', name: 'Ananya Verma', full_name: 'Ananya Verma', email: 'ananya.verma@student.edu', department: 'AIML', department_id: 'dept-aiml', section: '1A', section_id: 'sec-aiml-1a', year: 1, status: 'active' },
    { id: 'stu-003', student_id: '23N31A6603', roll_number: '23N31A6603', name: 'Rohan Gupta', full_name: 'Rohan Gupta', email: 'rohan.gupta@student.edu', department: 'AIML', department_id: 'dept-aiml', section: '1A', section_id: 'sec-aiml-1a', year: 1, status: 'active' },
    { id: 'stu-004', student_id: '22N31A0501', roll_number: '22N31A0501', name: 'Priya Nair', full_name: 'Priya Nair', email: 'priya.nair@student.edu', department: 'CSE', department_id: 'dept-cse', section: '2A', section_id: 'sec-cse-2a', year: 2, status: 'active' },
    { id: 'stu-005', student_id: '22N31A0502', roll_number: '22N31A0502', name: 'Vikram Reddy', full_name: 'Vikram Reddy', email: 'vikram.reddy@student.edu', department: 'CSE', department_id: 'dept-cse', section: '2A', section_id: 'sec-cse-2a', year: 2, status: 'active' },
    { id: 'stu-006', student_id: '22N31A0503', roll_number: '22N31A0503', name: 'Sneha Patel', full_name: 'Sneha Patel', email: 'sneha.patel@student.edu', department: 'CSE', department_id: 'dept-cse', section: '2B', section_id: 'sec-cse-2b', year: 2, status: 'active' },
    { id: 'stu-007', student_id: '21N31A0501', roll_number: '21N31A0501', name: 'Aditya Rao', full_name: 'Aditya Rao', email: 'aditya.rao@student.edu', department: 'CSE', department_id: 'dept-cse', section: '3A', section_id: 'sec-cse-3a', year: 3, status: 'active' },
    { id: 'stu-008', student_id: '21N31A0502', roll_number: '21N31A0502', name: 'Diya Menon', full_name: 'Diya Menon', email: 'diya.menon@student.edu', department: 'CSE', department_id: 'dept-cse', section: '3A', section_id: 'sec-cse-3a', year: 3, status: 'active' },
    { id: 'stu-009', student_id: '20N31A0501', roll_number: '20N31A0501', name: 'Kabir Khan', full_name: 'Kabir Khan', email: 'kabir.khan@student.edu', department: 'CSE', department_id: 'dept-cse', section: '4A', section_id: 'sec-cse-4a', year: 4, status: 'active' },
    { id: 'stu-010', student_id: '23N31A0401', roll_number: '23N31A0401', name: 'Meera Iyer', full_name: 'Meera Iyer', email: 'meera.iyer@student.edu', department: 'ECE', department_id: 'dept-ece', section: '1A', section_id: 'sec-ece-1a', year: 1, status: 'active' },
    { id: 'stu-011', student_id: '22N31A0401', roll_number: '22N31A0401', name: 'Siddharth Joshi', full_name: 'Siddharth Joshi', email: 'siddharth.joshi@student.edu', department: 'ECE', department_id: 'dept-ece', section: '2A', section_id: 'sec-ece-2a', year: 2, status: 'active' },
    { id: 'stu-012', student_id: '21N31A0401', roll_number: '21N31A0401', name: 'Tanvi Deshmukh', full_name: 'Tanvi Deshmukh', email: 'tanvi.deshmukh@student.edu', department: 'ECE', department_id: 'dept-ece', section: '3A', section_id: 'sec-ece-3a', year: 3, status: 'active' },
    { id: 'stu-013', student_id: '23N31A0201', roll_number: '23N31A0201', name: 'Varun Pillai', full_name: 'Varun Pillai', email: 'varun.pillai@student.edu', department: 'EEE', department_id: 'dept-eee', section: '1A', section_id: 'sec-eee-1a', year: 1, status: 'active' },
    { id: 'stu-014', student_id: '23N31A0301', roll_number: '23N31A0301', name: 'Kavya Hegde', full_name: 'Kavya Hegde', email: 'kavya.hegde@student.edu', department: 'MECH', department_id: 'dept-mech', section: '1A', section_id: 'sec-mech-1a', year: 1, status: 'active' },
    { id: 'stu-015', student_id: '23N31A0101', roll_number: '23N31A0101', name: 'Arjun Nambiar', full_name: 'Arjun Nambiar', email: 'arjun.nambiar@student.edu', department: 'CIVIL', department_id: 'dept-civil', section: '1A', section_id: 'sec-civil-1a', year: 1, status: 'active' },
    { id: 'stu-016', student_id: '23N31A1201', roll_number: '23N31A1201', name: 'Ishita Roy', full_name: 'Ishita Roy', email: 'ishita.roy@student.edu', department: 'IT', department_id: 'dept-it', section: '1A', section_id: 'sec-it-1a', year: 1, status: 'active' },
    { id: 'stu-017', student_id: '23N31A6701', roll_number: '23N31A6701', name: 'Manish Chawla', full_name: 'Manish Chawla', email: 'manish.chawla@student.edu', department: 'DS', department_id: 'dept-ds', section: '1A', section_id: 'sec-ds-1a', year: 1, status: 'active' },
    { id: 'stu-018', student_id: '22N31A6601', roll_number: '22N31A6601', name: 'Pooja Agarwal', full_name: 'Pooja Agarwal', email: 'pooja.agarwal@student.edu', department: 'AIML', department_id: 'dept-aiml', section: '2A', section_id: 'sec-aiml-2a', year: 2, status: 'pending' },
    { id: 'stu-019', student_id: '21N31A6601', roll_number: '21N31A6601', name: 'Rahul Bose', full_name: 'Rahul Bose', email: 'rahul.bose@student.edu', department: 'AIML', department_id: 'dept-aiml', section: '3A', section_id: 'sec-aiml-3a', year: 3, status: 'active' },
    { id: 'stu-020', student_id: '22N31A0504', roll_number: '22N31A0504', name: 'Swati Kulkarni', full_name: 'Swati Kulkarni', email: 'swati.kulkarni@student.edu', department: 'CSE', department_id: 'dept-cse', section: '2B', section_id: 'sec-cse-2b', year: 2, status: 'active' },
  ];

  mock.onGet(/\/api\/v2\/admin\/students.*/).reply(200, dummyStudents);

  // ── SmartBoards ─────────────────────────────────────────────────
  const dummySmartBoards = [
    { board_id: 'sb-001', room_id: 'room-301', building: 'Tech Tower', room_name: 'Lecture Hall 301', status: 'online', live: true, last_heartbeat_at: new Date(Date.now() - 1000 * 45).toISOString(), ip_address: '192.168.10.101', firmware_version: '5.5.0.62', current_session_id: 'sess-001', camera_status: 'ok', storage_usage: 45, cpu_load_percent: 24, memory_usage_mb: 1800, ram_total_gb: 4, network_latency_ms: 18 },
    { board_id: 'sb-002', room_id: 'room-302', building: 'Tech Tower', room_name: 'Lecture Hall 302', status: 'online', live: true, last_heartbeat_at: new Date(Date.now() - 1000 * 90).toISOString(), ip_address: '192.168.10.102', firmware_version: '5.5.0.62', current_session_id: 'sess-002', camera_status: 'ok', storage_usage: 52, cpu_load_percent: 32, memory_usage_mb: 2100, ram_total_gb: 4, network_latency_ms: 22 },
    { board_id: 'sb-003', room_id: 'room-201', building: 'Main Block', room_name: 'Seminar Room 201', status: 'online', live: true, last_heartbeat_at: new Date(Date.now() - 1000 * 30).toISOString(), ip_address: '192.168.10.103', firmware_version: '5.5.0.61', current_session_id: 'sess-003', camera_status: 'ok', storage_usage: 68, cpu_load_percent: 45, memory_usage_mb: 2400, ram_total_gb: 4, network_latency_ms: 14 },
    { board_id: 'sb-004', room_id: 'room-202', building: 'Main Block', room_name: 'AI Computing Lab', status: 'online', live: true, last_heartbeat_at: new Date(Date.now() - 1000 * 120).toISOString(), ip_address: '192.168.10.104', firmware_version: '5.5.0.62', current_session_id: 'sess-004', camera_status: 'warning', storage_usage: 82, cpu_load_percent: 68, memory_usage_mb: 3100, ram_total_gb: 4, network_latency_ms: 38 },
    { board_id: 'sb-005', room_id: 'room-105', building: 'Science Wing', room_name: 'Electronics Lab 105', status: 'online', live: true, last_heartbeat_at: new Date(Date.now() - 1000 * 200).toISOString(), ip_address: '192.168.10.105', firmware_version: '5.5.0.58', camera_status: 'ok', storage_usage: 38, cpu_load_percent: 18, memory_usage_mb: 1400, ram_total_gb: 4, network_latency_ms: 25 },
    { board_id: 'sb-006', room_id: 'room-108', building: 'Science Wing', room_name: 'Physics Lab 108', status: 'offline', live: false, last_heartbeat_at: new Date(Date.now() - 1000 * 60 * 60 * 36).toISOString(), ip_address: '192.168.10.106', firmware_version: '5.4.0.12', camera_status: 'offline', storage_usage: 95, cpu_load_percent: 0, memory_usage_mb: 0, ram_total_gb: 4, network_latency_ms: null },
    { board_id: 'sb-007', room_id: 'room-401', building: 'Innovation Hub', room_name: 'Project Studio 401', status: 'online', live: true, last_heartbeat_at: new Date(Date.now() - 1000 * 60).toISOString(), ip_address: '192.168.10.107', firmware_version: '5.5.0.62', camera_status: 'ok', storage_usage: 29, cpu_load_percent: 20, memory_usage_mb: 1650, ram_total_gb: 4, network_latency_ms: 12 },
    { board_id: 'sb-008', room_id: 'room-aud', building: 'Main Block', room_name: 'Central Auditorium', status: 'online', live: true, last_heartbeat_at: new Date(Date.now() - 1000 * 15).toISOString(), ip_address: '192.168.10.108', firmware_version: '5.5.0.62', camera_status: 'ok', storage_usage: 41, cpu_load_percent: 15, memory_usage_mb: 1500, ram_total_gb: 8, network_latency_ms: 10 }
  ];

  mock.onGet('/api/v2/admin/smartboards').reply(200, dummySmartBoards);

  // ── Rooms ───────────────────────────────────────────────────────
  const dummyRooms = [
    { id: 'room-301', number: 'LH-301', name: 'Lecture Hall 301', building: 'Tech Tower', floor: 3, capacity: 70, status: 'active', has_smartboard: true },
    { id: 'room-302', number: 'LH-302', name: 'Lecture Hall 302', building: 'Tech Tower', floor: 3, capacity: 70, status: 'active', has_smartboard: true },
    { id: 'room-201', number: 'SR-201', name: 'Seminar Room 201', building: 'Main Block', floor: 2, capacity: 60, status: 'active', has_smartboard: true },
    { id: 'room-202', number: 'LAB-202', name: 'AI Computing Lab', building: 'Main Block', floor: 2, capacity: 45, status: 'active', has_smartboard: true },
    { id: 'room-105', number: 'LAB-105', name: 'Electronics Lab 105', building: 'Science Wing', floor: 1, capacity: 50, status: 'active', has_smartboard: true },
    { id: 'room-108', number: 'LAB-108', name: 'Physics Lab 108', building: 'Science Wing', floor: 1, capacity: 50, status: 'active', has_smartboard: true },
    { id: 'room-401', number: 'PS-401', name: 'Project Studio 401', building: 'Innovation Hub', floor: 4, capacity: 40, status: 'active', has_smartboard: true },
    { id: 'room-aud', number: 'AUD-01', name: 'Central Auditorium', building: 'Main Block', floor: 1, capacity: 350, status: 'active', has_smartboard: true }
  ];

  mock.onGet('/api/v2/admin/rooms').reply(200, dummyRooms);

  // ── Subjects ────────────────────────────────────────────────────
  const dummySubjects = [
    { id: 'sub-001', course_code: 'CS401', name: 'Machine Learning', department: 'AIML', credits: 4, semester: 'Fall' },
    { id: 'sub-002', course_code: 'DS302', name: 'Data Structures & Algorithms', department: 'CSE', credits: 4, semester: 'Fall' },
    { id: 'sub-003', course_code: 'EC201', name: 'Digital Logic & Circuit Design', department: 'ECE', credits: 3, semester: 'Fall' },
    { id: 'sub-004', course_code: 'CS402', name: 'Cloud Computing Architecture', department: 'CSE', credits: 3, semester: 'Fall' },
    { id: 'sub-005', course_code: 'AI301', name: 'Deep Learning & Neural Networks', department: 'AIML', credits: 4, semester: 'Fall' },
    { id: 'sub-006', course_code: 'CS303', name: 'Database Management Systems', department: 'CSE', credits: 4, semester: 'Fall' },
    { id: 'sub-007', course_code: 'CS304', name: 'Computer Networks', department: 'CSE', credits: 3, semester: 'Fall' },
    { id: 'sub-008', course_code: 'EE202', name: 'Power Systems & Grid Tech', department: 'EEE', credits: 3, semester: 'Fall' },
    { id: 'sub-009', course_code: 'ME301', name: 'Applied Thermodynamics', department: 'MECH', credits: 4, semester: 'Fall' },
    { id: 'sub-010', course_code: 'CE201', name: 'Structural Analysis & Design', department: 'CIVIL', credits: 4, semester: 'Fall' }
  ];

  mock.onGet('/api/v2/admin/subjects').reply(200, dummySubjects);

  // ── Timetable Slots ─────────────────────────────────────────────
  const dummySlots = [
    { id: 'slot-1', subject_code: 'CS401', subject_name: 'Machine Learning', department: 'AIML', section: '1A', class_teacher: 'Dr. Geoffrey Hinton', room: 'LH-301', day_of_week: 'Monday', start_time: '09:00', end_time: '09:50' },
    { id: 'slot-2', subject_code: 'AI301', subject_name: 'Deep Learning', department: 'AIML', section: '1A', class_teacher: 'Dr. Yann LeCun', room: 'LH-301', day_of_week: 'Monday', start_time: '10:00', end_time: '10:50' },
    { id: 'slot-3', subject_code: 'DS302', subject_name: 'Data Structures & Algorithms', department: 'CSE', section: '2A', class_teacher: 'Dr. Ada Lovelace', room: 'SR-201', day_of_week: 'Monday', start_time: '11:00', end_time: '11:50' },
    { id: 'slot-4', subject_code: 'CS402', subject_name: 'Cloud Computing Architecture', department: 'CSE', section: '3A', class_teacher: 'Dr. Barbara Liskov', room: 'PS-401', day_of_week: 'Tuesday', start_time: '09:00', end_time: '09:50' },
    { id: 'slot-5', subject_code: 'EC201', subject_name: 'Digital Logic & Circuit Design', department: 'ECE', section: '1A', class_teacher: 'Dr. Claude Shannon', room: 'LAB-105', day_of_week: 'Tuesday', start_time: '10:00', end_time: '11:40' },
    { id: 'slot-6', subject_code: 'CS303', subject_name: 'Database Management Systems', department: 'CSE', section: '2B', class_teacher: 'Prof. Linus Torvalds', room: 'LH-302', day_of_week: 'Wednesday', start_time: '09:00', end_time: '09:50' },
    { id: 'slot-7', subject_code: 'CS401', subject_name: 'Machine Learning', department: 'AIML', section: '1A', class_teacher: 'Dr. Geoffrey Hinton', room: 'LAB-202', day_of_week: 'Thursday', start_time: '14:00', end_time: '15:40' },
    { id: 'slot-8', subject_code: 'EE202', subject_name: 'Power Systems', department: 'EEE', section: '1A', class_teacher: 'Dr. Nikola Tesla', room: 'SR-201', day_of_week: 'Friday', start_time: '10:00', end_time: '10:50' },
    { id: 'slot-9', subject_code: 'ME301', subject_name: 'Applied Thermodynamics', department: 'MECH', section: '1A', class_teacher: 'Dr. James Watt', room: 'LH-302', day_of_week: 'Friday', start_time: '11:00', end_time: '11:50' }
  ];

  mock.onGet('/api/v2/admin/timetable-slots').reply(200, dummySlots);

  // ── Timetable Slot mutations (swap / move / create) ─────────────
  mock.onPost('/api/v2/admin/timetable-slots').reply((config: any) => {
    const payload = JSON.parse(config.data || '{}');
    const newSlot = { id: `slot-${Date.now()}`, ...payload };
    dummySlots.push(newSlot);
    return [201, newSlot];
  });

  mock.onPut(/\/api\/v2\/admin\/timetable-slots\/.+/).reply((config: any) => {
    const id = config.url?.split('/').pop();
    const payload = JSON.parse(config.data || '{}');
    const idx = dummySlots.findIndex((s) => s.id === id);
    if (idx === -1) return [404, { error: 'Slot not found' }];
    dummySlots[idx] = { ...dummySlots[idx], ...payload };
    return [200, dummySlots[idx]];
  });

  mock.onDelete(/\/api\/v2\/admin\/timetable-slots\/.+/).reply((config: any) => {
    const id = config.url?.split('/').pop();
    const idx = dummySlots.findIndex((s) => s.id === id);
    if (idx === -1) return [404, { error: 'Slot not found' }];
    dummySlots.splice(idx, 1);
    return [200, { success: true }];
  });

  mock.onPost(/\/api\/v2\/admin\/timetable-slots\/.+\/override/).reply(() => [200, { success: true }]);

  // ── Active Sessions ─────────────────────────────────────────────
  mock.onGet('/api/v2/admin/sessions/active').reply(200, [
    {
      id: 'sess-001',
      course_code: 'CS401',
      subject_name: 'Machine Learning',
      faculty_id: 'fac-103',
      faculty_name: 'Dr. Geoffrey Hinton',
      section_id: 'sec-aiml-1a',
      section_name: 'AIML_1A',
      room_id: 'room-301',
      room_number: 'LH-301',
      status: 'active',
      session_type: 'lecture',
      started_at: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
      present_count: 51,
      absent_count: 3
    },
    {
      id: 'sess-002',
      course_code: 'DS302',
      subject_name: 'Data Structures & Algorithms',
      faculty_id: 'fac-102',
      faculty_name: 'Dr. Ada Lovelace',
      section_id: 'sec-cse-2a',
      section_name: 'CSE_2A',
      room_id: 'room-201',
      room_number: 'SR-201',
      status: 'active',
      session_type: 'lecture',
      started_at: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
      present_count: 53,
      absent_count: 3
    },
    {
      id: 'sess-003',
      course_code: 'EC201',
      subject_name: 'Digital Logic & Circuit Design',
      faculty_id: 'fac-105',
      faculty_name: 'Dr. Claude Shannon',
      section_id: 'sec-ece-1a',
      section_name: 'ECE_1A',
      room_id: 'room-105',
      room_number: 'LAB-105',
      status: 'active',
      session_type: 'lab',
      started_at: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
      present_count: 54,
      absent_count: 2
    },
    {
      id: 'sess-004',
      course_code: 'AI301',
      subject_name: 'Deep Learning & Neural Networks',
      faculty_id: 'fac-104',
      faculty_name: 'Dr. Yann LeCun',
      section_id: 'sec-aiml-2a',
      section_name: 'AIML_2A',
      room_id: 'room-202',
      room_number: 'LAB-202',
      status: 'active',
      session_type: 'lecture',
      started_at: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
      present_count: 49,
      absent_count: 3
    }
  ]);

  // ── Allocations ─────────────────────────────────────────────────
  const dummyAllocations = [
    { id: 'alloc-1', faculty_id: 'fac-103', faculty_name: 'Dr. Geoffrey Hinton', faculty_email: 'geoffrey.hinton@univ.edu', course_code: 'CS401', course_name: 'Machine Learning', section_name: 'AIML_1A', semester: 'Fall 2026', total_students: 54 },
    { id: 'alloc-2', faculty_id: 'fac-104', faculty_name: 'Dr. Yann LeCun', faculty_email: 'yann.lecun@univ.edu', course_code: 'AI301', course_name: 'Deep Learning', section_name: 'AIML_2A', semester: 'Fall 2026', total_students: 52 },
    { id: 'alloc-3', faculty_id: 'fac-102', faculty_name: 'Dr. Ada Lovelace', faculty_email: 'ada.lovelace@univ.edu', course_code: 'DS302', course_name: 'Data Structures', section_name: 'CSE_2A', semester: 'Fall 2026', total_students: 56 },
    { id: 'alloc-4', faculty_id: 'fac-107', faculty_name: 'Dr. Barbara Liskov', faculty_email: 'barbara.liskov@univ.edu', course_code: 'CS402', course_name: 'Cloud Computing', section_name: 'CSE_3A', semester: 'Fall 2026', total_students: 62 },
    { id: 'alloc-5', faculty_id: 'fac-105', faculty_name: 'Dr. Claude Shannon', faculty_email: 'claude.shannon@univ.edu', course_code: 'EC201', course_name: 'Digital Logic', section_name: 'ECE_1A', semester: 'Fall 2026', total_students: 56 },
    { id: 'alloc-6', faculty_id: 'fac-110', faculty_name: 'Dr. Nikola Tesla', faculty_email: 'nikola.tesla@univ.edu', course_code: 'EE202', course_name: 'Power Systems', section_name: 'EEE_1A', semester: 'Fall 2026', total_students: 48 },
    { id: 'alloc-7', faculty_id: 'fac-111', faculty_name: 'Dr. James Watt', faculty_email: 'james.watt@univ.edu', course_code: 'ME301', course_name: 'Applied Thermodynamics', section_name: 'MECH_1A', semester: 'Fall 2026', total_students: 55 }
  ];

  mock.onGet('/api/v2/admin/allocations').reply(200, dummyAllocations);

  // ── Enrollments ─────────────────────────────────────────────────
  mock.onGet('/api/v2/admin/enrollments').reply(200, [
    { id: 'enr-1', student_name: 'Aarav Sharma', student_id: '23N31A6601', course_code: 'CS401', course_name: 'Machine Learning', section_id: 'AIML_1A', status: 'active' },
    { id: 'enr-2', student_name: 'Ananya Verma', student_id: '23N31A6602', course_code: 'CS401', course_name: 'Machine Learning', section_id: 'AIML_1A', status: 'active' },
    { id: 'enr-3', student_name: 'Rohan Gupta', student_id: '23N31A6603', course_code: 'CS401', course_name: 'Machine Learning', section_id: 'AIML_1A', status: 'active' },
    { id: 'enr-4', student_name: 'Priya Nair', student_id: '22N31A0501', course_code: 'DS302', course_name: 'Data Structures', section_id: 'CSE_2A', status: 'active' },
    { id: 'enr-5', student_name: 'Vikram Reddy', student_id: '22N31A0502', course_code: 'DS302', course_name: 'Data Structures', section_id: 'CSE_2A', status: 'active' },
    { id: 'enr-6', student_name: 'Meera Iyer', student_id: '23N31A0401', course_code: 'EC201', course_name: 'Digital Logic', section_id: 'ECE_1A', status: 'active' }
  ]);

  // ── Security Events ─────────────────────────────────────────────
  mock.onGet(/\/api\/v1\/admin\/security\/events.*/).reply(200, [
    {
      event_id: 'evt-001',
      actor_id: '23N31A6601',
      action_type: 'Multiple Failed Scans',
      resource: 'SmartBoard Room 301',
      description: 'Face matching failed 5 times consecutively for user.',
      created_at: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
      resolved: false
    },
    {
      event_id: 'evt-002',
      actor_id: 'fac-105',
      action_type: 'Manual Override',
      resource: 'Session EC201',
      description: 'Faculty manually overrode attendance for 2 students.',
      created_at: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
      resolved: true
    }
  ]);

  // ── Notifications List ──────────────────────────────────────────
  mock.onGet(/\/api\/v1\/notifications(\?.*)?/).reply(200, {
    total: 3,
    notifications: [
      {
        id: 'notif-1',
        institution_id: 'inst-1',
        version: 1,
        source_type: 'admin',
        notification_type: 'academic',
        priority: 'P1',
        severity: null,
        status: 'ACTIVE',
        title: 'Mid-term Exam Schedule Revised',
        body: 'The mid-term exam schedule for Semester 4 has been revised. Please review your respective course timetables.',
        target_spec: { audience: 'students', semester: 4 },
        audience_count: 840,
        requires_acknowledgement: true,
        created_by: 'admin@intelliattend.app',
        created_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
        updated_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
        expires_at: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString(),
      },
      {
        id: 'notif-2',
        institution_id: 'inst-1',
        version: 1,
        source_type: 'system',
        notification_type: 'system',
        priority: 'P2',
        severity: null,
        status: 'ARCHIVED',
        title: 'SmartBoard Firmware Update 5.5.0',
        body: 'Automated maintenance cycle completed across Tech Tower and Main Block displays.',
        target_spec: { audience: 'all' },
        audience_count: 4430,
        requires_acknowledgement: false,
        created_by: 'system',
        created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
        updated_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
        expires_at: null,
      }
    ]
  });

  // Pass through everything else
  mock.onAny().passThrough();
  
  console.log('IntelliAttend Admin Panel: Enhanced Realistic Mock Data Loaded');
}
}
