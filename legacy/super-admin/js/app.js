const API_BASE = "http://localhost:8000/api/v1";
const AUTH_URL = `${API_BASE}/auth/login`;

// DOM Elements
const navLinks = document.querySelectorAll('.nav-links li[data-page]');
const sections = document.querySelectorAll('.page-section');
const tenantForm = document.getElementById('onboard-tenant-form');
const saveConfigsBtn = document.getElementById('save-configs');
const notificationArea = document.getElementById('notification-area');

// State
let token = localStorage.getItem('admin_token');
let userRole = localStorage.getItem('admin_role');

// --- INITIAL LOAD ---
loadTenants();

// --- NAVIGATION ---
navLinks.forEach(link => {
    link.addEventListener('click', () => {
        const page = link.dataset.page;

        // Update Nav
        navLinks.forEach(l => l.classList.remove('active'));
        link.classList.add('active');

        // Update View
        sections.forEach(s => s.classList.add('hidden'));
        const activeSection = document.getElementById(page);
        if (activeSection) activeSection.classList.remove('hidden');

        // Load Data
        if (page === 'tenants') loadTenants();
        if (page === 'configs') loadConfigs();
        if (page === 'audit-logs') loadAuditLogs();
    });
});

// --- API HELPER ---
async function fetchAPI(endpoint, options = {}) {

    const headers = {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
        ...options.headers
    };

    const res = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers
    });

    if (res.status === 401) {
        logout();
        return;
    }

    return res;
}

// --- TENANTS ---
async function loadTenants() {
    try {
        const res = await fetchAPI('/super-admin/tenants');
        if (!res || !res.ok) return;

        const tenants = await res.json();

        const tbody = document.querySelector('#tenants-table tbody');
        tbody.innerHTML = tenants.map(t => `
            <tr>
                <td>${escapeHTML(t.tenant_id)}</td>
                <td>${escapeHTML(t.name)}</td>
                <td><span class="status-badge">${escapeHTML(t.subscription_tier)}</span></td>
                <td><span class="status-badge status-${escapeHTML(t.status.toLowerCase())}">${escapeHTML(t.status)}</span></td>
                <td>
                    <button class="btn-sm text-primary" onclick="toggleTenant('${escapeHTML(t.tenant_id)}', '${escapeHTML(t.status)}')">
                        <i class="fas fa-power-off"></i>
                    </button>
                </td>
            </tr>
        `).join('');
    } catch (e) {
        console.error(e);
        showNotification("Failed to load tenants", "error");
    }
}

tenantForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
        full_name: document.getElementById('t-name').value,
        short_name: document.getElementById('t-short').value,
        contact_email: document.getElementById('t-email').value,
        tier: document.getElementById('t-tier').value,
        address: "Default Address" // Added as per schema
    };

    try {
        const res = await fetchAPI('/super-admin/tenants', {
            method: "POST",
            body: JSON.stringify(payload)
        });

        if (res.ok) {
            showNotification("Tenant Onboarded!", "success");
            tenantForm.reset();
            loadTenants();
        } else {
            const err = await res.json();
            showNotification(err.detail || "Onboarding failed", "error");
        }
    } catch (e) {
        showNotification("Network error", "error");
    }
});

window.toggleTenant = async (id, currentStatus) => {
    const newStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    if (!confirm(`Change status to ${newStatus}?`)) return;

    try {
        await fetchAPI(`/super-admin/tenants/${id}`, {
            method: "PATCH",
            body: JSON.stringify({ status: newStatus })
        });
        loadTenants();
        showNotification(`Tenant ${newStatus}`, "success");
    } catch (e) {
        showNotification("Update failed", "error");
    }
};

// --- CONFIGS ---
async function loadConfigs() {
    try {
        const res = await fetchAPI('/super-admin/configs');
        if (!res || !res.ok) return;

        const configs = await res.json();
        document.getElementById('conf-qr-rot').value = configs.qr_rotation_seconds || 5;
        document.getElementById('conf-window').value = configs.attendance_window_minutes || 10;
        document.getElementById('conf-gps').value = configs.gps_radius_meters || 50;
        document.getElementById('conf-wifi').value = configs.wifi_trust_strictness || 'high';
    } catch (e) {
        showNotification("Failed to load configs", "error");
    }
}

saveConfigsBtn.addEventListener('click', async () => {
    const updates = {
        qr_rotation_seconds: parseInt(document.getElementById('conf-qr-rot').value),
        attendance_window_minutes: parseInt(document.getElementById('conf-window').value),
        gps_radius_meters: parseInt(document.getElementById('conf-gps').value),
        wifi_trust_strictness: document.getElementById('conf-wifi').value
    };

    try {
        const res = await fetchAPI('/super-admin/configs', {
            method: "PUT",
            body: JSON.stringify(updates)
        });

        if (res.ok) {
            showNotification("System Configs Updated!", "success");
        } else {
            showNotification("Config update failed", "error");
        }
    } catch (e) {
        showNotification("Network error", "error");
    }
});

// --- AUDIT LOGS ---
async function loadAuditLogs() {
    try {
        const res = await fetchAPI('/super-admin/audit-logs');
        if (!res || !res.ok) return;

        const logs = await res.json();
        const tbody = document.querySelector('#audit-logs-body');

        tbody.innerHTML = logs.map(l => `
            <tr>
                <td>${escapeHTML(new Date(l.timestamp).toLocaleString())}</td>
                <td>${escapeHTML(l.actor_id.substring(0, 8))}...</td>
                <td><strong>${escapeHTML(l.action_type)}</strong></td>
                <td>${escapeHTML(l.resource)}</td>
                <td class="audit-details">${escapeHTML(JSON.stringify(l.details).substring(0, 50))}...</td>
            </tr>
        `).join('');
    } catch (e) {
        showNotification("Failed to load logs", "error");
    }
}

// Utils
function showNotification(msg, type = "info") {
    const toast = document.createElement("div");
    toast.className = `notif-toast show`;
    toast.style.borderColor = type === 'error' ? '#ef4444' : (type === 'success' ? '#22c55e' : '#3b82f6');
    toast.innerHTML = `<strong>${type.toUpperCase()}</strong><p>${msg}</p>`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// Logout Handler
document.querySelector('.settings-btn')?.addEventListener('click', logout);
