/**
 * IntelliAttend Admin Auth Logic
 * Handles JWT, Redirects, and Identity Recovery
 */

const API_BASE = 'http://localhost:8000/api/v1';

document.addEventListener('DOMContentLoaded', () => {
    // 1. Handle Login
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('login-btn');
            const originalText = btn.innerHTML;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Authenticating...';
            btn.disabled = true;

            const payload = {
                username: document.getElementById('login-id').value,
                password: document.getElementById('login-password').value,
                role: document.getElementById('login-role').value
            };

            try {
                const res = await fetch(`${API_BASE}/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (!res.ok) {
                    const error = await res.json();
                    throw new Error(error.detail || 'Authentication failed');
                }

                const data = await res.json();

                // Store session
                localStorage.setItem('admin_token', data.access_token);
                localStorage.setItem('admin_role', payload.role);
                localStorage.setItem('admin_user_id', payload.username);

                showNotification('Success', 'Access Granted. Redirecting...', 'success');

                // Redirect based on role
                setTimeout(() => {
                    const isSuperAdminPath = window.location.pathname.includes('/super-admin/');
                    if (payload.role === 'super_admin') {
                        window.location.href = isSuperAdminPath ? 'index.html' : 'super-admin/index.html';
                    } else {
                        window.location.href = isSuperAdminPath ? '../index.html' : 'index.html';
                    }
                }, 1000);

            } catch (err) {
                showNotification('Access Denied', err.message, 'error');
                btn.innerHTML = originalText;
                btn.disabled = false;
            }
        });
    }

    // 2. Handle Username Recovery
    const usernameForm = document.getElementById('username-form');
    if (usernameForm) {
        usernameForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('recover-email').value;
            const btn = document.getElementById('recover-user-btn');

            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending...';

            try {
                const res = await fetch(`${API_BASE}/auth/forgot-username`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email })
                });
                const data = await res.json();
                showNotification(data.success === "True" ? 'Success' : 'Check Email', data.message, 'success');
            } catch (err) {
                showNotification('Error', 'Failed to process request', 'error');
            } finally {
                btn.disabled = false;
                btn.innerHTML = 'Send ID <i class="fas fa-paper-plane"></i>';
            }
        });
    }

    // 3. Handle Password Reset Initiation
    const passwordForm = document.getElementById('password-form');
    if (passwordForm) {
        passwordForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('reset-id').value;
            const email = document.getElementById('reset-email').value;
            const btn = document.getElementById('reset-init-btn');

            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verifying...';

            try {
                const res = await fetch(`${API_BASE}/auth/forgot-password`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id, email })
                });
                const data = await res.json();
                if (data.success === "True") {
                    showNotification('Token Sent', 'Check your email for the reset token.', 'success');
                    // In a real app, we might redirect to reset-password.html here
                } else {
                    showNotification('Failed', data.message, 'error');
                }
            } catch (err) {
                showNotification('Error', 'Failed to initiate reset', 'error');
            } finally {
                btn.disabled = false;
                btn.innerHTML = 'Verify & Send Token <i class="fas fa-shield-check"></i>';
            }
        });
    }
});

/**
 * Global notification helper
 */
function showNotification(title, message, type = 'info') {
    const container = document.getElementById('notif-container');
    const toast = document.createElement('div');
    toast.className = `notif-toast ${type}`;
    toast.innerHTML = `
        <div style="font-weight: 700; margin-bottom: 4px;">${title}</div>
        <div style="font-size: 13px; opacity: 0.9;">${message}</div>
    `;
    container.appendChild(toast);

    setTimeout(() => toast.classList.add('show'), 100);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 500);
    }, 4000);
}

/**
 * Auth Guard - Call this at the top of protected pages
 */
window.checkAuth = function (requiredRole = null) {
    const token = localStorage.getItem('admin_token');
    const role = localStorage.getItem('admin_role');

    if (!token) {
        const isSuperAdminPath = window.location.pathname.includes('/super-admin/');
        window.location.href = isSuperAdminPath ? 'login.html' : 'login.html';
        // Note: If they are in a subfolder deeper than super-admin, this might need adjustment.
        // But for our current structure, 'login.html' works because they are likely in super-admin/index.html
        return;
    }

    if (requiredRole && role !== requiredRole) {
        alert('Insufficient Permissions');
        const isSuperAdminPath = window.location.pathname.includes('/super-admin/');
        if (role === 'super_admin') {
            window.location.href = isSuperAdminPath ? 'index.html' : 'super-admin/index.html';
        } else {
            window.location.href = isSuperAdminPath ? '../index.html' : 'index.html';
        }
    }
}

/**
 * XSS Protection - Escape HTML strings
 */
window.escapeHTML = function (str) {
    if (str === null || str === undefined) return '';
    const div = document.createElement('div');
    div.textContent = String(str);
    return div.innerHTML;
};

/**
 * Logout helper
 */
window.logout = function () {
    localStorage.clear();
    const isSuperAdminPath = window.location.pathname.includes('/super-admin/');
    window.location.href = isSuperAdminPath ? 'login.html' : 'login.html';
}
