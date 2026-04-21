// --- Global Helpers ---
const getAuthHeaders = () => {
    const token = localStorage.getItem('admin_token');
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    };
};

window.addListItem = function (containerId, inputClass, placeholder) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const item = document.createElement('div');
    item.className = 'input-with-icon list-item';
    item.innerHTML = `
        <i class="fas fa-minus-circle remove-btn" onclick="this.parentElement.remove()"></i>
        <input type="text" class="${inputClass}" placeholder="${placeholder}" required>
    `;
    container.appendChild(item);
};

window.toggleUserFields = function () {
    const roleField = document.getElementById('user-role');
    if (!roleField) return;
    const type = roleField.value;
    document.getElementById('faculty-fields').style.display = type === 'faculty' ? 'block' : 'none';
    document.getElementById('student-fields').style.display = type === 'student' ? 'block' : 'none';

    document.querySelectorAll('#student-fields input').forEach(i => i.required = type === 'student');
    document.querySelectorAll('#faculty-fields input').forEach(i => i.required = type === 'faculty');
};

// --- Navigation Engine ---
function initNavigation() {
    const navLinks = document.querySelectorAll('.nav-links li[data-page]');
    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            loadPage(link.getAttribute('data-page'));
        });
    });
    // Default load
    loadPage('institution');
}

function loadPage(page) {
    const mainSection = document.getElementById('main-section');
    if (!mainSection) return;

    let title, subtitle, content;
    switch (page) {
        case 'vault':
            title = 'Campus Vault';
            subtitle = 'Complete overview of all hierarchical data in the system.';
            content = getVaultDashboard();
            break;
        case 'institution':
            title = 'Institution Onboarding';
            subtitle = 'Define the top-level university identity.';
            content = getInstitutionForm();
            break;
        case 'campuses':
            title = 'Campus Settings';
            subtitle = 'Map out physical campus geofences.';
            content = getCampusForm();
            break;
        case 'blocks':
            title = 'Building Blocks';
            subtitle = 'Register multi-floor building footprints.';
            content = getBlockForm();
            break;
        case 'rooms':
            title = 'Infrastructure Room';
            subtitle = 'Configure WiFi BSSIDs and BLE Beacons per room.';
            content = getRoomForm();
            break;
        case 'departments':
            title = 'Academic Departments';
            subtitle = 'Organize the educational structure.';
            content = getDepartmentForm();
            break;
        case 'subjects':
            title = 'Curriculum Subjects';
            subtitle = 'Add theory and specialized lab courses.';
            content = getSubjectForm();
            break;
        case 'sections':
            title = 'Academic Sections';
            subtitle = 'Group student cohorts by year and semester.';
            content = getSectionForm();
            break;
        case 'timetable':
            title = 'Timetable Control';
            subtitle = 'Schedule room-subject-faculty pairings.';
            content = getTimetableForm();
            break;
        case 'users':
            title = 'Identity Management';
            subtitle = 'Onboard students and faculty records.';
            content = getUserForm();
            break;
        case 'sessions':
            title = 'Attendance Operations';
            subtitle = 'Monitor live class sessions and real-time student count.';
            content = getSessionDashboard();
            break;
        case 'analytics':
            // The actual render logic is handled by Analytics.renderDashboard()
            // But we need to return a placeholder or trigger it.
            setTimeout(() => {
                if (window.Analytics) window.Analytics.renderDashboard();
            }, 50);
            return; // Exit early as Analytics.renderDashboard handles the mainSection
        default:
            title = 'Module Pending';
            subtitle = 'This component is in the roadmap.';
            content = '<p>Work in progress.</p>';
    }

    mainSection.innerHTML = `
        <div class="page-header">
            <h2>${escapeHTML(title)}</h2>
            <p>${escapeHTML(subtitle)}</p>
        </div>
        <div class="dashboard-grid">
            ${content}
            <div class="sidebar-info">
                <div class="card glass info-card">
                    <h3>Hierarchy Context</h3>
                    <p style="font-size: 13px; line-height: 1.6; margin-bottom: 15px;">
                        Enterprise data requires sequential creation. Ensure parent IDs exist.
                    </p>
                    <ul id="context-tips">
                        <li><i class="fas fa-check"></i> Linked to Firebase</li>
                        <li><i class="fas fa-check"></i> Audit trails enabled</li>
                    </ul>
                </div>
            </div>
        </div>
    `;
    initFormHandlers();
}

// --- Form Components (HTML Generators) ---
function getInstitutionForm() {
    return `
        <div class="form-container glass">
            <div class="form-header"><h3>University Base</h3></div>
            <form id="institution-form">
                <div class="form-group"><label>Full Name</label><input type="text" id="full-name" required></div>
                <div class="form-group"><label>Short Name/ID</label><input type="text" id="short-name" required></div>
                <div class="form-group"><label>Address</label><input type="text" id="address" required></div>
                <div class="form-row">
                    <div class="form-group flex-1"><label>Lat</label><input type="number" step="any" id="lat" value="17.5563"></div>
                    <div class="form-group flex-1"><label>Lng</label><input type="number" step="any" id="lng" value="78.5616"></div>
                </div>
                <button type="submit" class="btn-primary">Onboard Institution</button>
            </form>
        </div>
    `;
}

function getCampusForm() {
    return `
        <div class="form-container glass">
            <div class="form-header"><h3>Campus Geofence</h3></div>
            <form id="campus-form">
                <div class="form-group"><label>Campus ID</label><input type="text" id="c-id" value="mrcet_main" required></div>
                <div class="form-group"><label>Campus Name</label><input type="text" id="c-name" placeholder="Main Campus" required></div>
                <div class="form-row">
                    <div class="form-group flex-1"><label>Lat</label><input type="number" step="any" id="c-lat" value="17.5563"></div>
                    <div class="form-group flex-1"><label>Lng</label><input type="number" step="any" id="c-lng" value="78.5616"></div>
                </div>
                <div class="form-group"><label>Radius (m)</label><input type="number" id="c-radius" value="800"></div>
                <button type="submit" class="btn-primary">Save Geofence</button>
            </form>
        </div>
    `;
}

function getBlockForm() {
    return `
        <div class="form-container glass">
            <div class="form-header"><h3>Block Definition</h3></div>
            <form id="block-form">
                <div class="form-group"><label>Block ID</label><input type="text" id="b-id" placeholder="block_4" required></div>
                <div class="form-group"><label>Block Name</label><input type="text" id="b-name" placeholder="CI Block" required></div>
                <div class="form-group"><label>Total Floors</label><input type="number" id="b-floors" value="3" required></div>
                <button type="submit" class="btn-primary">Create Block</button>
            </form>
        </div>
    `;
}

function getRoomForm() {
    return `
        <div class="form-container glass extended">
            <div class="form-header"><h3>Classroom & Infrastructure</h3></div>
            <form id="room-form">
                <div class="form-row">
                    <div class="form-group flex-1"><label>Room ID</label><input type="text" id="r-id" required></div>
                    <div class="form-group flex-1"><label>Block</label><input type="text" id="r-block" value="ci_block" required></div>
                    <div class="form-group flex-1"><label>Floor</label><input type="number" id="r-floor" value="0" required></div>
                </div>
                <div class="form-row">
                    <div class="form-group flex-1"><label>Lat</label><input type="number" step="any" id="r-lat" value="17.5563"></div>
                    <div class="form-group flex-1"><label>Lng</label><input type="number" step="any" id="r-lng" value="78.5616"></div>
                </div>
                <div class="form-group">
                    <label>Wi-Fi BSSIDs</label>
                    <div id="bssid-list" class="dynamic-list">
                        <div class="list-item"><input type="text" class="bssid-input" placeholder="aa:bb:cc:dd:ee:ff" required></div>
                    </div>
                    <button type="button" class="btn-secondary" onclick="addListItem('bssid-list', 'bssid-input', 'MAC Address')">Add AP</button>
                </div>
                <button type="submit" class="btn-primary">Save Infrastructure</button>
            </form>
        </div>
    `;
}

function getDepartmentForm() {
    return `
        <div class="form-container glass">
            <div class="form-header"><h3>Academic Department</h3></div>
            <form id="dept-form">
                <div class="form-group"><label>Dept Name</label><input type="text" id="d-name" required></div>
                <div class="form-group"><label>Dept Code</label><input type="text" id="d-code" required></div>
                <button type="submit" class="btn-primary">Add Dept</button>
            </form>
        </div>
    `;
}

function getSubjectForm() {
    return `
        <div class="form-container glass">
            <div class="form-header"><h3>Subject/Course</h3></div>
            <form id="subject-form">
                <div class="form-group"><label>Subject Code</label><input type="text" id="s-id" required></div>
                <div class="form-group"><label>Full Name</label><input type="text" id="s-name" required></div>
                <button type="submit" class="btn-primary">Register Subject</button>
            </form>
        </div>
    `;
}

function getSectionForm() {
    return `
        <div class="form-container glass">
            <div class="form-header"><h3>Academic Section</h3></div>
            <form id="section-form">
                <div class="form-group"><label>Section ID</label><input type="text" id="sec-id" required></div>
                <div class="form-group"><label>Year</label><input type="number" id="sec-year" value="3" required></div>
                <div class="form-group"><label>Semester</label><input type="text" id="sec-sem" value="I-Sem" required></div>
                <button type="submit" class="btn-primary">Create Section</button>
            </form>
        </div>
    `;
}

function getUserForm() {
    return `
        <div class="form-container glass">
            <div class="form-header"><h3>User Onboarding</h3></div>
            <form id="user-form">
                <div class="form-group">
                    <label>Role</label>
                    <select id="user-role" onchange="toggleUserFields()">
                        <option value="student">Student</option>
                        <option value="faculty">Faculty</option>
                    </select>
                </div>
                <div class="form-group"><label>Full Name</label><input type="text" id="u-name" required></div>
                <div class="form-group"><label>Email</label><input type="email" id="u-email" required></div>
                <div id="student-fields">
                    <div class="form-group"><label>Roll Number</label><input type="text" id="u-roll"></div>
                    <div class="form-group"><label>Section ID</label><input type="text" id="u-section" value="ci_2025_a"></div>
                </div>
                <div id="faculty-fields" style="display:none">
                    <div class="form-group"><label>Designation</label><input type="text" id="u-designation"></div>
                </div>
                <button type="submit" class="btn-primary">Save User Record</button>
            </form>
        </div>
    `;
}

function getTimetableForm() {
    return `
        <div class="form-container glass">
            <div class="form-header"><h3>Timetable Setup</h3></div>
            <p style="text-align:center; padding: 20px;">Use the Subject mapping tool for slot registration.</p>
        </div>
    `;
}

function getSessionDashboard() {
    setTimeout(loadSessionData, 100);
    return `
        <div class="session-dashboard" style="width: 100%; max-width: 1400px;">
            <div id="session-loading" style="text-align: center; padding: 60px;">
                <i class="fas fa-spinner fa-spin" style="font-size: 48px; color: var(--accent);"></i>
                <p style="margin-top: 20px; font-size: 18px;">Fetching active sessions...</p>
            </div>
            <div id="session-content" style="display: none;"></div>
        </div>
    `;
}

async function loadSessionData() {
    try {
        const res = await fetch('http://localhost:8000/api/v1/sessions/active', {
            headers: getAuthHeaders()
        });
        if (!res.ok) throw new Error('Failed to load active sessions');
        const data = await res.json();
        renderSessionContent(data);
    } catch (err) {
        document.getElementById('session-loading').innerHTML = `
            <i class="fas fa-exclamation-triangle" style="font-size: 48px; color: #ff6b6b;"></i>
            <p style="margin-top: 20px;">Error: ${err.message}</p>
        `;
    }
}

function renderSessionContent(sessions) {
    const container = document.getElementById('session-content');
    const loading = document.getElementById('session-loading');
    if (!container || !loading) return;

    if (!sessions || sessions.length === 0) {
        container.innerHTML = `
            <div class="card glass" style="padding: 60px; text-align: center;">
                <i class="fas fa-calendar-times" style="font-size: 48px; opacity: 0.3; margin-bottom: 20px;"></i>
                <p style="font-size: 18px; opacity: 0.7;">No active sessions at the moment.</p>
            </div>
        `;
    } else {
        container.innerHTML = `
            <div class="grid-layout" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 20px;">
                ${sessions.map(s => `
                    <div class="card glass session-card" style="padding: 24px; border-radius: 16px;">
                        <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 16px;">
                            <h4 style="margin: 0; color: var(--accent);">${escapeHTML(s.subject_id)}</h4>
                            <span class="status-badge" style="background: rgba(34, 197, 94, 0.1); color: #22c55e;">LIVE</span>
                        </div>
                        <p style="margin: 4px 0; font-size: 14px;"><i class="fas fa-user-tie" style="width: 20px; opacity: 0.6;"></i> Faculty: ${escapeHTML(s.faculty_id)}</p>
                        <p style="margin: 4px 0; font-size: 14px;"><i class="fas fa-door-open" style="width: 20px; opacity: 0.6;"></i> Room: ${escapeHTML(s.classroom_id || 'N/A')}</p>
                        <div style="margin-top: 20px; padding-top: 16px; border-top: 1px solid rgba(255,255,255,0.1);">
                            <div style="display: flex; justify-content: space-between; align-items: center;">
                                <span style="font-size: 13px; opacity: 0.7;">Attendance</span>
                                <span style="font-weight: 700; font-size: 18px;">${parseInt(s.student_count || 0)}</span>
                            </div>
                            <div style="width: 100%; height: 6px; background: rgba(255,255,255,0.1); border-radius: 3px; margin-top: 8px; overflow: hidden;">
                                <div style="width: ${Math.min((parseInt(s.student_count || 0)) * 2, 100)}%; height: 100%; background: var(--accent); border-radius: 3px;"></div>
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    loading.style.display = 'none';
    container.style.display = 'block';
}

function getVaultDashboard() {
    // Load data asynchronously
    setTimeout(loadVaultData, 100);
    return `
        <div class="vault-dashboard" style="width: 100%; max-width: 1400px;">
            <div id="vault-loading" style="text-align: center; padding: 60px;">
                <i class="fas fa-spinner fa-spin" style="font-size: 48px; color: var(--accent);"></i>
                <p style="margin-top: 20px; font-size: 18px;">Loading database snapshot...</p>
            </div>
            <div id="vault-content" style="display: none;"></div>
        </div>
    `;
}

// --- Data Submission Bridge ---
function initFormHandlers() {
    const activeForm = document.querySelector('form');
    if (!activeForm) return;

    activeForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const feedback = activeForm.querySelector('button[type="submit"]');
        feedback.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Submitting...';

        try {
            const result = await processForm(activeForm.id);
            showNotification('Success', `Registered successfully: ${result}`);
            feedback.innerHTML = '<i class="fas fa-check"></i> Success';
            // activeForm.reset();
        } catch (err) {
            showNotification('Error', err.message);
            feedback.innerHTML = '<i class="fas fa-times"></i> Failed';
        } finally {
            setTimeout(() => { if (feedback) feedback.innerHTML = 'Submit Record'; }, 2000);
        }
    });
}

async function processForm(formId) {
    const API_BASE = 'http://localhost:8000';
    let endpoint = '';
    let payload = {};

    switch (formId) {
        case 'institution-form':
            endpoint = '/api/v1/admin/institutions';
            payload = {
                full_name: document.getElementById('full-name').value,
                short_name: document.getElementById('short-name').value,
                address: document.getElementById('address').value,
                latitude: parseFloat(document.getElementById('lat').value),
                longitude: parseFloat(document.getElementById('lng').value)
            };
            break;
        case 'campus-form':
            endpoint = '/api/v1/admin/institutions'; // Root institution creates a campus
            payload = {
                full_name: document.getElementById('c-name').value,
                short_name: document.getElementById('c-id').value,
                address: 'Main Campus',
                latitude: parseFloat(document.getElementById('c-lat').value),
                longitude: parseFloat(document.getElementById('c-lng').value),
                radius: parseInt(document.getElementById('c-radius').value)
            };
            break;
        case 'block-form':
            endpoint = '/api/v1/admin/infrastructure/blocks';
            payload = {
                block_id: document.getElementById('b-id').value,
                campus_id: 'mrcet_main',
                name: document.getElementById('b-name').value,
                total_floors: parseInt(document.getElementById('b-floors').value)
            };
            break;
        case 'room-form':
            endpoint = '/api/v1/admin/infrastructure/rooms';
            payload = {
                room_id: document.getElementById('r-id').value,
                building: document.getElementById('r-block').value,
                floor: parseInt(document.getElementById('r-floor').value),
                institution_id: 'mrcet_main',
                latitude: parseFloat(document.getElementById('r-lat').value),
                longitude: parseFloat(document.getElementById('r-lng').value),
                wifi_bssids: Array.from(document.querySelectorAll('.bssid-input')).map(i => i.value)
            };
            break;
        case 'dept-form':
            endpoint = '/api/v1/admin/departments';
            payload = {
                name: document.getElementById('d-name').value,
                code: document.getElementById('d-code').value,
                institution_id: 'mrcet_main'
            };
            break;
        case 'subject-form':
            endpoint = '/api/v1/admin/academic/subjects';
            payload = {
                subject_id: document.getElementById('s-id').value,
                name: document.getElementById('s-name').value,
                department_id: 'mrcet_cse'
            };
            break;
        case 'section-form':
            endpoint = '/api/v1/admin/academic/sections';
            payload = {
                section_id: document.getElementById('sec-id').value,
                department_id: 'mrcet_cse',
                campus_id: 'mrcet_main',
                section_name: 'A', academic_year: '2025-26', semester: 'I-Sem',
                year: parseInt(document.getElementById('sec-year').value)
            };
            break;
        case 'user-form':
            const role = document.getElementById('user-role').value;
            endpoint = (role === 'student') ? '/api/v1/admin/students' : '/api/v1/admin/faculty';
            payload = {
                name: document.getElementById('u-name').value,
                email: document.getElementById('u-email').value,
                department_id: 'mrcet_cse'
            };
            if (role === 'student') {
                payload.roll_number = document.getElementById('u-roll').value;
                payload.section_id = document.getElementById('u-section').value;
                payload.year = 3;
            } else {
                payload.designation = document.getElementById('u-designation').value;
            }
            break;
    }

    const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload)
    });

    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || 'Validation failed');
    }
    const data = await res.json();
    return data.id || data.roll_number || data.room_id || data.department_id || data.block_id || data.institution_id || 'Done';
}

function showNotification(title, message) {
    const n = document.createElement('div');
    n.className = 'notif-toast glass';
    n.innerHTML = `<strong>${title}</strong><p>${message}</p>`;
    document.body.appendChild(n);
    setTimeout(() => n.classList.add('show'), 100);
    setTimeout(() => { n.classList.remove('show'); setTimeout(() => n.remove(), 500); }, 3000);
}

// --- Vault Data Loader ---
async function loadVaultData() {
    try {
        const res = await fetch('http://localhost:8000/api/v1/admin/snapshot', {
            headers: getAuthHeaders()
        });
        if (!res.ok) throw new Error('Failed to load snapshot');
        const data = await res.json();
        renderVaultContent(data);
    } catch (err) {
        document.getElementById('vault-loading').innerHTML = `
            <i class="fas fa-exclamation-triangle" style="font-size: 48px; color: #ff6b6b;"></i>
            <p style="margin-top: 20px;">Error: ${err.message}</p>
        `;
    }
}

function renderVaultContent(data) {
    const statsCards = `
        <div class="stats-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-bottom: 30px;">
            <div class="stat-card glass" style="padding: 24px; text-align: center; border-radius: 16px;">
                <i class="fas fa-university" style="font-size: 32px; color: var(--accent); margin-bottom: 12px;"></i>
                <h3 style="font-size: 28px; margin: 0;">${parseInt(data.campuses.length)}</h3>
                <p style="margin: 4px 0 0; opacity: 0.7;">Campuses</p>
            </div>
            <div class="stat-card glass" style="padding: 24px; text-align: center; border-radius: 16px;">
                <i class="fas fa-building" style="font-size: 32px; color: var(--accent); margin-bottom: 12px;"></i>
                <h3 style="font-size: 28px; margin: 0;">${parseInt(data.blocks.length)}</h3>
                <p style="margin: 4px 0 0; opacity: 0.7;">Blocks</p>
            </div>
            <div class="stat-card glass" style="padding: 24px; text-align: center; border-radius: 16px;">
                <i class="fas fa-door-open" style="font-size: 32px; color: var(--accent); margin-bottom: 12px;"></i>
                <h3 style="font-size: 28px; margin: 0;">${parseInt(data.rooms.length)}</h3>
                <p style="margin: 4px 0 0; opacity: 0.7;">Rooms</p>
            </div>
            <div class="stat-card glass" style="padding: 24px; text-align: center; border-radius: 16px;">
                <i class="fas fa-sitemap" style="font-size: 32px; color: var(--accent); margin-bottom: 12px;"></i>
                <h3 style="font-size: 28px; margin: 0;">${parseInt(data.departments.length)}</h3>
                <p style="margin: 4px 0 0; opacity: 0.7;">Departments</p>
            </div>
            <div class="stat-card glass" style="padding: 24px; text-align: center; border-radius: 16px;">
                <i class="fas fa-book" style="font-size: 32px; color: var(--accent); margin-bottom: 12px;"></i>
                <h3 style="font-size: 28px; margin: 0;">${parseInt(data.subjects.length)}</h3>
                <p style="margin: 4px 0 0; opacity: 0.7;">Subjects</p>
            </div>
            <div class="stat-card glass" style="padding: 24px; text-align: center; border-radius: 16px;">
                <i class="fas fa-users" style="font-size: 32px; color: var(--accent); margin-bottom: 12px;"></i>
                <h3 style="font-size: 28px; margin: 0;">${parseInt(data.students_count)}</h3>
                <p style="margin: 4px 0 0; opacity: 0.7;">Students</p>
            </div>
        </div>
    `;

    const tables = `
        ${renderTable('Campuses', data.campuses, ['name', 'status', 'radius_meters'])}
        ${renderTable('Departments', data.departments, ['name', 'code', 'status'])}
        ${renderTable('Blocks', data.blocks, ['name', 'campus_id', 'total_floors'])}
        ${renderTable('Rooms', data.rooms, ['room_id', 'building', 'floor'])}
        ${renderTable('Sections', data.sections, ['section_id', 'section_name', 'academic_year'])}
        ${renderTable('Subjects', data.subjects, ['subject_id', 'name', 'department_id'])}
    `;

    document.getElementById('vault-loading').style.display = 'none';
    document.getElementById('vault-content').style.display = 'block';
    document.getElementById('vault-content').innerHTML = statsCards + tables;
}

function renderTable(title, items, fields) {
    if (!items || items.length === 0) {
        return `
            <div class="data-table glass" style="padding: 24px; margin-bottom: 24px; border-radius: 16px;">
                <h3 style="margin: 0 0 16px; font-size: 20px;">
                    <i class="fas fa-table" style="margin-right: 8px; color: var(--accent);"></i>
                    ${title}
                </h3>
                <p style="opacity: 0.6; text-align: center; padding: 20px;">No records found</p>
            </div>
        `;
    }

    const headers = fields.map(f => `<th style="padding: 12px; text-align: left; border-bottom: 2px solid rgba(255,255,255,0.1);">${escapeHTML(f.replace('_', ' ').toUpperCase())}</th>`).join('');
    const rows = items.map(item => {
        const cells = fields.map(f => `<td style="padding: 12px; border-bottom: 1px solid rgba(255,255,255,0.05);">${escapeHTML(item[f])}</td>`).join('');
        return `<tr style="transition: background 0.2s;" onmouseover="this.style.background='rgba(255,255,255,0.03)'" onmouseout="this.style.background='transparent'">${cells}</tr>`;
    }).join('');

    return `
        <div class="data-table glass" style="padding: 24px; margin-bottom: 24px; border-radius: 16px; overflow: hidden;">
            <h3 style="margin: 0 0 16px; font-size: 20px;">
                <i class="fas fa-table" style="margin-right: 8px; color: var(--accent);"></i>
                ${title} <span style="opacity: 0.5; font-size: 14px; font-weight: 400;">(${items.length})</span>
            </h3>
            <div style="overflow-x: auto;">
                <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                    <thead><tr>${headers}</tr></thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        </div>
    `;
}

// --- Bootstrap ---
document.addEventListener('DOMContentLoaded', () => {
    initNavigation();

    // Logout Handler
    document.querySelector('.settings-btn')?.addEventListener('click', logout);
});
