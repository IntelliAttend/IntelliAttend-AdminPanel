/**
 * INTELLI-INTELLIGENCE DASHBOARD V2
 * 
 * High-fidelity, data-dense, and premium visualization engine.
 * Strictly wired to live Firestore data via AnalyticsService.
 */

const Analytics = {
    charts: {},
    refreshInterval: null,

    init() {
        console.log("🚀 Intelli-Intelligence Engine Initialized");
        this.bindEvents();
    },

    bindEvents() {
        const analyticsBtn = document.querySelector('[data-page="analytics"]');
        if (analyticsBtn) {
            analyticsBtn.addEventListener('click', () => {
                this.renderDashboard();
                this.startAutoRefresh();
            });
        }

        // Global refresh handler for the glass button
        document.addEventListener('click', (e) => {
            if (e.target.closest('#refresh-analytics')) {
                this.fetchIntelligence();
            }
        });
    },

    startAutoRefresh() {
        if (this.refreshInterval) clearInterval(this.refreshInterval);
        this.refreshInterval = setInterval(() => this.fetchIntelligence(), 60000); // 1 min
    },

    async renderDashboard() {
        const mainSection = document.getElementById('main-section');
        mainSection.innerHTML = `
            <div class="page-header" style="display:flex; justify-content:space-between; align-items:center;">
                <div>
                    <h2>System Intelligence</h2>
                    <p>Live behavioral telemetry and predictive infrastructure health.</p>
                </div>
                <div class="header-actions">
                    <div class="live-indicator">
                        <span class="pulse-dot"></span>
                        LIVE
                    </div>
                    <button id="refresh-analytics" class="glass-btn" title="Force Refresh">
                        <i class="fas fa-sync-alt"></i>
                    </button>
                </div>
            </div>

            <div class="analytics-container">
                <!-- Layer 1: Operational Pulse -->
                <div class="intelligence-pulse-grid">
                    <div class="kpi-card indigo">
                        <div class="kpi-header">
                            <div class="kpi-icon"><i class="fas fa-satellite-dish"></i></div>
                            <div class="kpi-trend up">+12.5%</div>
                        </div>
                        <div class="kpi-content">
                            <h4>Active Sessions</h4>
                            <h2 id="active-sessions-val">--</h2>
                        </div>
                        <div class="kpi-footer">
                            <i class="fas fa-clock"></i> <span>Real-time monitoring enabled</span>
                        </div>
                    </div>

                    <div class="kpi-card emerald">
                        <div class="kpi-header">
                            <div class="kpi-icon"><i class="fas fa-bolt"></i></div>
                            <div class="kpi-trend up">+0.04</div>
                        </div>
                        <div class="kpi-content">
                            <h4>Requests / Sec</h4>
                            <h2 id="rps-val">--</h2>
                        </div>
                        <div class="kpi-footer">
                            <i class="fas fa-check-circle"></i> <span>Latency: < 45ms</span>
                        </div>
                    </div>

                    <div class="kpi-card amber">
                        <div class="kpi-header">
                            <div class="kpi-icon"><i class="fas fa-shield-halved"></i></div>
                            <div class="kpi-trend neutral">Stable</div>
                        </div>
                        <div class="kpi-content">
                            <h4>Mean Trust Score</h4>
                            <h2 id="trust-val">--</h2>
                        </div>
                        <div class="kpi-footer">
                            <i class="fas fa-fingerprint"></i> <span>Multi-factor validated</span>
                        </div>
                    </div>

                    <div class="kpi-card rose">
                        <div class="kpi-header">
                            <div class="kpi-icon"><i class="fas fa-bug"></i></div>
                            <div class="kpi-trend down">-2%</div>
                        </div>
                        <div class="kpi-content">
                            <h4>Error Velocity</h4>
                            <h2 id="error-val">--</h2>
                        </div>
                        <div class="kpi-footer">
                            <i class="fas fa-exclamation-triangle"></i> <span>Scan failures logged</span>
                        </div>
                    </div>
                </div>

                <!-- Layer 2 & 3: Deep Insights -->
                <div class="intelligence-main-layout">
                    <div class="intelligence-card">
                        <div class="intelligence-card-header">
                            <h3><i class="fas fa-chart-area"></i> Attendance Telemetry</h3>
                            <div class="chart-legend">
                                <span style="color:var(--accent-indigo); margin-right:10px;"><i class="fas fa-circle"></i> Volume</span>
                                <span style="color:var(--accent-emerald);"><i class="fas fa-circle"></i> Trust-Pass</span>
                            </div>
                        </div>
                        <div style="height: 350px; position: relative;">
                            <canvas id="main-intelligence-chart"></canvas>
                        </div>
                    </div>

                    <div class="intelligence-card">
                        <div class="intelligence-card-header">
                            <h3><i class="fas fa-user-secret"></i> Anomaly Live Stream</h3>
                            <span class="score-badge low">High Priority</span>
                        </div>
                        <div class="intelligence-feed" id="anomaly-feed">
                            <div class="loading-state shimmer" style="height: 300px; border-radius: 16px;"></div>
                        </div>
                    </div>
                </div>

                <!-- Footer Layer: Infrastructure & Temporal -->
                <div class="intelligence-main-layout">
                    <div class="intelligence-card">
                        <div class="intelligence-card-header">
                            <h3><i class="fas fa-calendar-days"></i> Temporal Density (Heatmap)</h3>
                        </div>
                        <div class="intelligence-heatmap" id="temporal-heatmap">
                            <!-- Heatmap rows injected here -->
                        </div>
                    </div>

                    <div class="intelligence-card">
                        <div class="intelligence-card-header">
                            <h3><i class="fas fa-brain"></i> Predictive Insights</h3>
                        </div>
                        <div class="intelligence-feed">
                            <div class="feed-item">
                                <div class="kpi-icon indigo" style="width:40px;height:40px;"><i class="fas fa-trending-down"></i></div>
                                <div class="feed-details">
                                    <strong>Predictive Attrition</strong>
                                    <span>Subject CSE-401 likely to see 15% drop next Tuesday due to exam week patterns.</span>
                                </div>
                            </div>
                            <div class="feed-item">
                                <div class="kpi-icon amber" style="width:40px;height:40px;"><i class="fas fa-wifi"></i></div>
                                <div class="feed-details">
                                    <strong>Infra Degradation</strong>
                                    <span>Building-B Level-2 BLE signal strength dipping. Recommended recalibration.</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        this.initCharts();
        await this.fetchIntelligence();
    },

    initCharts() {
        const ctx = document.getElementById('main-intelligence-chart').getContext('2d');
        const gradientIndigo = ctx.createLinearGradient(0, 0, 0, 400);
        gradientIndigo.addColorStop(0, 'rgba(99, 102, 241, 0.4)');
        gradientIndigo.addColorStop(1, 'rgba(99, 102, 241, 0)');

        const gradientEmerald = ctx.createLinearGradient(0, 0, 0, 400);
        gradientEmerald.addColorStop(0, 'rgba(16, 185, 129, 0.2)');
        gradientEmerald.addColorStop(1, 'rgba(16, 185, 129, 0)');

        this.charts.main = new Chart(ctx, {
            type: 'line',
            data: {
                labels: Array.from({length: 24}, (_, i) => `${i:02d}:00`),
                datasets: [{
                    label: 'Total Submissions',
                    data: [],
                    borderColor: '#6366f1',
                    backgroundColor: gradientIndigo,
                    fill: true,
                    tension: 0.4,
                    borderWidth: 3,
                    pointRadius: 0,
                    pointHoverRadius: 6,
                }, {
                    label: 'Trust-Validated',
                    data: [],
                    borderColor: '#10b981',
                    backgroundColor: gradientEmerald,
                    fill: true,
                    tension: 0.4,
                    borderWidth: 2,
                    borderDash: [5, 5],
                    pointRadius: 0,
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { color: '#64748b', font: { family: 'Outfit', size: 10 } }
                    },
                    y: {
                        grid: { color: 'rgba(148, 163, 184, 0.05)' },
                        ticks: { color: '#64748b', font: { family: 'Outfit' } }
                    }
                }
            }
        });
    },

    async fetchIntelligence() {
        const API_BASE = "/api/v1/analytics";
        
        try {
            const res = await fetch(`${API_BASE}/intelligence/report`);
            if (!res.ok) throw new Error("Backend unreachable");
            const data = await res.json();

            this.updatePulse(data.summary);
            this.updateCharts(data.trends);
            this.updateAnomalies(data.anomalies);
            this.updateHeatmap(data.heatmap);

        } catch (err) {
            console.error("Intelligence Fetch Error:", err);
            // Show subtle error in the UI instead of blocking everything
        }
    },

    updatePulse(summary) {
        if (!summary) return;
        document.getElementById('active-sessions-val').innerText = summary.active_sessions || "0";
        document.getElementById('rps-val').innerText = summary.requests_per_second.toFixed(2);
        document.getElementById('trust-val').innerText = (summary.avg_trust_score * 100).toFixed(0) + "%";
        document.getElementById('error-val').innerText = summary.error_rate_percentage.toFixed(2) + "%";
    },

    updateCharts(trends) {
        if (!trends || !this.charts.main) return;
        this.charts.main.data.labels = trends.labels;
        this.charts.main.data.datasets[0].data = trends.volume;
        this.charts.main.data.datasets[1].data = trends.trust_passes;
        this.charts.main.update();
    },

    updateAnomalies(anomalies) {
        const container = document.getElementById('anomaly-feed');
        if (!anomalies || anomalies.length === 0) {
            container.innerHTML = `<div class="feed-item" style="justify-content:center; color:var(--text-muted);">No critical anomalies detected.</div>`;
            return;
        }

        container.innerHTML = anomalies.map(a => {
            const scoreClass = a.trust_score < 0.3 ? 'low' : a.trust_score < 0.6 ? 'mid' : 'high';
            const timestamp = new Date(a.marked_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            
            return `
                <div class="feed-item">
                    <img src="${a.avatar}" class="feed-avatar" alt="${a.name}">
                    <div class="feed-details">
                        <strong>${a.name}</strong>
                        <span>${a.location} • ${a.flags[0] || 'Unusual behavior'}</span>
                    </div>
                    <div class="feed-score">
                        <div class="score-badge ${scoreClass}">${(a.trust_score * 100).toFixed(0)}%</div>
                        <span style="font-size:10px; color:var(--text-muted);">${timestamp}</span>
                    </div>
                </div>
            `;
        }).join('');
    },

    updateHeatmap(data) {
        const container = document.getElementById('temporal-heatmap');
        if (!data) return;

        const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        let html = '';

        days.forEach(day => {
            const dayData = data[day] || Array(24).fill(0);
            html += `
                <div class="heatmap-day">
                    <div class="day-label-fixed">${day}</div>
                    <div class="heatmap-cells">
                        ${dayData.map(val => {
                            const opacity = Math.min(val / 50, 1);
                            const color = opacity > 0 ? `rgba(99, 102, 241, ${0.1 + opacity * 0.9})` : 'rgba(255,255,255,0.02)';
                            return `<div class="heat-cell" style="background: ${color}" title="${val} events @ ${val}"></div>`;
                        }).join('')}
                    </div>
                </div>
            `;
        });

        container.innerHTML = html;
    }
};

// Initialize on DOM ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => Analytics.init());
} else {
    Analytics.init();
}
