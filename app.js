document.addEventListener('DOMContentLoaded', () => {
    // ─── Navigation ────────────────────────────────────────────────────────────
    const navHistory  = ['dashboard'];
    const topNavTitle = document.getElementById('nav-title');
    const navBackBtn  = document.getElementById('nav-back-btn');
    const navItems    = document.querySelectorAll('.nav-item');
    const screens     = document.querySelectorAll('.screen');

    function navigateTo(targetId) {
        if (navHistory[navHistory.length - 1] === targetId) return;
        navHistory.push(targetId);
        updateNavUI(targetId);
        loadScreenData(targetId);
    }

    function goBack() {
        if (navHistory.length > 1) {
            navHistory.pop();
            const prev = navHistory[navHistory.length - 1];
            updateNavUI(prev);
            loadScreenData(prev);
        }
    }

    function updateNavUI(targetId) {
        navItems.forEach(n => n.classList.toggle('active', n.getAttribute('data-target') === targetId));
        const titles = { dashboard:'Dashboard', analytics:'Analytics', challenge:'Challenge', leaderboard:'Leaderboard', settings:'Settings', terms:'Terms & Conditions' };
        if (topNavTitle) topNavTitle.innerText = titles[targetId] || 'Level Up';
        if (navBackBtn)  navBackBtn.style.visibility = navHistory.length > 1 ? 'visible' : 'hidden';
        screens.forEach(s => s.classList.toggle('active', s.id === targetId));
    }

    if (navBackBtn) navBackBtn.addEventListener('click', goBack);
    navItems.forEach(item => item.addEventListener('click', () => navigateTo(item.getAttribute('data-target'))));

    // ─── State ─────────────────────────────────────────────────────────────────
    let currentChallenge = null;
    let wallet           = { available: 500, locked: 0, deducted: 0 };
    let transactions     = [];
    let currentAnalyticsPeriod = 'weekly';
    let userProfile      = {};

    // ─── API ───────────────────────────────────────────────────────────────────
    const BASE_URL = 'http://localhost:3001';

    async function apiFetch(endpoint, method = 'GET', body = null) {
        try {
            const opts = { method, headers: { 'Content-Type': 'application/json' } };
            if (body) opts.body = JSON.stringify(body);
            const res = await fetch(BASE_URL + endpoint, opts);
            if (!res.ok) throw new Error(`API Error: ${res.status}`);
            return await res.json();
        } catch (err) {
            console.error('API:', err);
            showNotification('error', 'Connection Error', 'Could not reach the server.');
            throw err;
        }
    }

    // ─── Screen Data Loader ────────────────────────────────────────────────────
    async function loadScreenData(targetId) {
        try {
            if (targetId === 'dashboard') {
                const data = await apiFetch('/analytics/dashboard');
                updateDashboard(data);
            } else if (targetId === 'analytics') {
                const data = await apiFetch('/analytics/chart?period=' + currentAnalyticsPeriod);
                updateAnalytics(data);
            } else if (targetId === 'challenge') {
                const data = await apiFetch('/challenge/status');
                currentChallenge = data.challenge || null;
                updateChallengeUI();
            } else if (targetId === 'settings') {
                const data = await apiFetch('/user');
                wallet       = data.wallet       || wallet;
                transactions = data.transactions || transactions;
                userProfile  = data.profile      || userProfile;
                updateWalletUI();
                updateProfileUI(userProfile);
            } else if (targetId === 'leaderboard') {
                const data = await apiFetch('/leaderboard');
                renderLeaderboard(data.users);
            }
        } catch (e) { showEmptyState(targetId); }
    }

    // ─── Dashboard ─────────────────────────────────────────────────────────────
    const APP_COLORS = {
        'Instagram': '#E1306C', 'YouTube': '#FF0000', 'WhatsApp': '#25D366',
        'Chrome': '#4285F4', 'Spotify': '#1DB954', 'Twitter/X': '#1DA1F2',
        'TikTok': '#010101', 'Facebook': '#1877F2'
    };
    const APP_ABBR = {
        'Instagram':'IG','YouTube':'YT','WhatsApp':'WA','Chrome':'CH',
        'Spotify':'SP','Twitter/X':'TX','TikTok':'TK','Facebook':'FB'
    };

    function updateDashboard(apiData) {
        if (!apiData) return;
        const { todayMins, appOpens, apps, insights } = apiData;

        const h = Math.floor((todayMins||0) / 60);
        const m = (todayMins||0) % 60;

        const hoursEl    = document.querySelector('.time-display .hours') || document.getElementById('dash-main-hours');
        const minsEl     = document.querySelector('.time-display .mins')  || document.getElementById('dash-main-mins');
        const totalEl    = document.getElementById('dash-total-time');
        const opensEl    = document.getElementById('dash-app-opens');

        if (hoursEl)  hoursEl.innerText = `${h}h`;
        if (minsEl)   minsEl.innerText  = `${m}m`;
        if (totalEl)  totalEl.innerText = `${h}h ${m}m`;
        if (opensEl)  opensEl.innerText = appOpens || '--';

        // Show live sync badge
        const syncBadge = document.getElementById('sync-badge');
        if (syncBadge && userProfile.screenTimePermissionGranted) syncBadge.style.display = 'block';

        // Hide permission banner if granted
        const permBanner = document.getElementById('permission-banner');
        if (permBanner) {
            permBanner.style.display = userProfile.screenTimePermissionGranted ? 'none' : 'flex';
        }

        // Dynamic app list
        const appListEl = document.getElementById('dash-app-list');
        if (appListEl && apps && apps.length > 0) {
            appListEl.innerHTML = apps.map(app => {
                const color = APP_COLORS[app.name] || '#71717A';
                const abbr  = APP_ABBR[app.name]  || app.name.slice(0,2).toUpperCase();
                return `
                <div class="app-item">
                    <div class="app-icon" style="background-color:${color};display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:13px;color:#fff;">${abbr}</div>
                    <div class="app-info">
                        <span class="app-name">${app.name} <span style="font-size:12px;color:var(--text-muted);margin-left:4px;">${app.pct}%</span></span>
                        <span class="app-time">${app.timeStr}</span>
                    </div>
                    <div class="app-bar-container"><div class="app-bar" style="width:${Math.min(app.pct,100)}%;background-color:${color};"></div></div>
                </div>`;
            }).join('');
        } else if (appListEl) {
            appListEl.innerHTML = '<div style="text-align:center;padding:20px 0;color:var(--text-muted);font-size:13px;">No usage data yet. Grant screen time permission.</div>';
        }

        // Progress circle
        const dashProgress = document.querySelector('.progress-circle .progress');
        if (dashProgress) {
            const limit = currentChallenge ? currentChallenge.limitMins : 120;
            const pct   = Math.min((todayMins||0) / limit, 1);
            dashProgress.style.strokeDashoffset = (251 - 251 * pct).toString();
            dashProgress.style.stroke = (todayMins||0) > limit ? 'var(--accent-red)' : 'var(--primary)';
        }

        // Insights
        if (insights) {
            const tIcon = document.getElementById('insight-trend-icon');
            const tText = document.getElementById('insight-trend-text');
            if (tIcon && tText) {
                if (insights.trendDir === 'up')        { tIcon.innerText='📈'; tText.innerText=`Usage increased by ${insights.trendPct}% vs last week.`; }
                else if (insights.trendDir === 'down') { tIcon.innerText='📉'; tText.innerText=`Usage decreased by ${insights.trendPct}% vs last week.`; }
                else                                   { tIcon.innerText='⚖️'; tText.innerText='Usage same as last week.'; }
            }
            const topAppEl   = document.getElementById('insight-top-app');
            const bestDayEl  = document.getElementById('insight-best-day');
            const worstDayEl = document.getElementById('insight-worst-day');
            const exceededEl = document.getElementById('dash-insight-exceeded');
            if (topAppEl)   topAppEl.innerText   = insights.topApp   || '--';
            if (bestDayEl)  bestDayEl.innerText  = insights.bestDay  || '--';
            if (worstDayEl) worstDayEl.innerText = insights.worstDay || '--';
            if (exceededEl) exceededEl.innerText  = insights.exceededCount > 0
                ? `You've exceeded your limit ${insights.exceededCount} times this week.`
                : "You haven't exceeded your limit this week. Great job!";
        }
    }

    // ─── Analytics ─────────────────────────────────────────────────────────────
    function updateAnalytics(apiData) {
        const chartEl = document.getElementById('analytics-chart');
        if (!chartEl || !apiData) return;

        const { displayData, daysToShow, labels, limitMins, avgMins, topApp, comparison } = apiData;
        const maxScale = Math.max(...(displayData || [0]), 180);
        chartEl.innerHTML = '';
        chartEl.style.gap = daysToShow > 7 ? '2px' : '8px';

        let totalMins = 0, daysExceeded = 0;
        (displayData || []).forEach((mins, i) => {
            totalMins += mins;
            const limitToUse = currentChallenge ? currentChallenge.limitMins : (limitMins || 120);
            const isExceeded = mins > limitToUse;
            if (isExceeded) daysExceeded++;
            const heightPct = (mins / maxScale) * 100;
            const barColor  = isExceeded ? 'var(--accent-red)' : 'var(--accent-green)';

            const w = document.createElement('div');
            w.className = 'bar-wrapper';
            w.style.flex = '1';
            w.innerHTML = `
                <div class="bar ${i===displayData.length-1?'today':''}" style="height:${heightPct}%;background-color:${barColor};min-width:${daysToShow>7?'4px':'20px'};width:100%;"></div>
                <span style="font-size:${daysToShow>7?'10px':'12px'}">${labels?labels[i]:''}</span>`;
            chartEl.appendChild(w);
        });

        const avgEl      = document.getElementById('analytics-avg');
        const totalEl    = document.getElementById('analytics-total');
        const limitEl    = document.getElementById('analytics-limit');
        const exceededEl = document.getElementById('analytics-exceeded');
        const topAppEl   = document.getElementById('analytics-top-app');

        if (avgEl)      avgEl.innerText      = `${Math.floor((avgMins||0)/60)}h ${(avgMins||0)%60}m`;
        if (totalEl)    totalEl.innerText    = `${Math.floor(totalMins/60)}h ${totalMins%60}m`;
        if (limitEl)    limitEl.innerText    = `${Math.floor((limitMins||120)/60)}h ${(limitMins||120)%60}m`;
        if (exceededEl) exceededEl.innerText = `${daysExceeded} Days`;
        if (topAppEl)   topAppEl.innerText   = topApp || '--';

        const cIcon = document.getElementById('analytics-compare-icon');
        const cText = document.getElementById('analytics-compare-text');
        if (cIcon && cText && comparison) {
            const map = { stable: ['⚖️','var(--text-muted)'], increased: ['📈','var(--accent-red)'], decreased: ['📉','var(--accent-green)'] };
            const [icon, color] = map[comparison.status] || map.stable;
            cIcon.innerText   = icon;
            cText.innerText   = comparison.message;
            cText.style.color = color;
        }
    }

    // ─── Wallet ────────────────────────────────────────────────────────────────
    function updateWalletUI() {
        const ids = [
            ['wallet-available','settings-wallet-avail','dash-wallet-avail'],
            ['wallet-locked','settings-wallet-lock','dash-wallet-lock'],
            ['wallet-deducted','settings-wallet-deduct','dash-wallet-deduct']
        ];
        const vals = [`₹${wallet.available}`, `₹${wallet.locked}`, `-₹${wallet.deducted}`];
        ids.forEach((group, i) => group.forEach(id => { const el=document.getElementById(id); if(el) el.innerText=vals[i]; }));
    }

    // ─── Profile UI ────────────────────────────────────────────────────────────
    function updateProfileUI(profile) {
        if (!profile) return;
        userProfile = profile;

        // Nav avatar
        const navPic = document.getElementById('nav-profile-pic');
        if (navPic) {
            if (profile.photoUrl) {
                navPic.innerHTML = `<img src="${profile.photoUrl}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" alt="Profile">`;
            } else {
                navPic.innerHTML = '👤';
            }
        }

        // Settings profile section
        const nameEl  = document.getElementById('settings-user-name');
        const emailEl = document.getElementById('settings-user-email');
        const cityEl  = document.getElementById('settings-user-city');
        const bioEl   = document.getElementById('settings-user-bio');
        const bioRow  = document.getElementById('settings-bio-row');
        const avatarEl = document.getElementById('settings-avatar');

        if (nameEl)  nameEl.innerText  = profile.name  || 'You';
        if (emailEl) emailEl.innerText = profile.email || '—';
        if (cityEl)  cityEl.innerText  = profile.city ? `📍 ${profile.city}` : (profile.region ? `📍 ${profile.region}` : '—');

        if (bioEl && profile.bio) {
            bioEl.innerText = profile.bio;
            if (bioRow) bioRow.style.display = 'block';
        }

        if (avatarEl) {
            if (profile.photoUrl) {
                avatarEl.innerHTML = `<img src="${profile.photoUrl}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" alt="Avatar">`;
            } else {
                avatarEl.innerHTML = '👤';
            }
        }

        // Stats
        const completedEl   = document.getElementById('settings-completed');
        const streakEl      = document.getElementById('settings-streak');
        const bestStreakEl  = document.getElementById('settings-best-streak');
        const scoreEl       = document.getElementById('settings-score');

        if (completedEl)  completedEl.innerText  = `${profile.totalChallengesCompleted||0} Challenges`;
        if (streakEl)     streakEl.innerText      = `${profile.currentStreak||0} Days ${profile.currentStreak>0?'🔥':''}`;
        if (bestStreakEl) bestStreakEl.innerText   = `${profile.bestStreak||0} Days`;
        if (scoreEl)      scoreEl.innerText        = `${profile.totalScore||0} pts`;

        // Screen time sync status
        const syncDot  = document.getElementById('sync-status-dot');
        const syncText = document.getElementById('sync-status-text');
        const lastSync = document.getElementById('last-sync-time');

        if (profile.screenTimePermissionGranted) {
            if (syncDot)  { syncDot.style.background = 'var(--accent-green)'; }
            if (syncText) syncText.innerText = 'Permission granted ✓';
        } else {
            if (syncDot)  { syncDot.style.background = 'var(--accent-red)'; }
            if (syncText) syncText.innerText = 'Permission not granted';
        }

        if (lastSync) {
            lastSync.innerText = profile.lastScreenTimeSync
                ? `Last sync: ${new Date(profile.lastScreenTimeSync).toLocaleString('en-IN', {day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}`
                : 'Last sync: Never';
        }
    }

    // ─── Leaderboard ───────────────────────────────────────────────────────────
    function renderLeaderboard(users) {
        const list = document.getElementById('leaderboard-content');
        const myBanner = document.getElementById('my-rank-banner');
        if (!list) return;

        if (!users || users.length === 0) {
            list.innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-muted);">No leaderboard data yet.</div>';
            return;
        }

        // Find & highlight my entry
        const myIdx = users.findIndex(u => u.isMe);
        if (myIdx !== -1 && myBanner) {
            myBanner.style.display = 'block';
            document.getElementById('my-rank-num').innerText  = `#${myIdx + 1}`;
            document.getElementById('my-rank-score').innerText = `${users[myIdx].score} pts`;
        }

        const medals = ['🥇','🥈','🥉'];

        list.innerHTML = users.map((u, i) => {
            const isMe      = u.isMe;
            const medal     = medals[i] || '';
            const rankColor = i < 3 ? 'var(--accent-amber)' : 'var(--text-muted)';
            const avatar    = u.photoUrl
                ? `<img src="${u.photoUrl}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" alt="${u.name}">`
                : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:18px;">${u.name.charAt(0).toUpperCase()}</div>`;

            return `
            <div style="display:flex;justify-content:space-between;align-items:center;
                        padding:14px 16px;border-bottom:1px solid var(--card-border);
                        background:${isMe ? 'rgba(59,130,246,0.06)' : 'transparent'};
                        border-left:${isMe ? '3px solid var(--accent-blue)' : '3px solid transparent'};">
                <div style="display:flex;align-items:center;gap:12px;">
                    <div style="font-weight:700;width:28px;text-align:center;color:${rankColor};font-size:${i<3?'18px':'14px'};">${medal || (i+1)}</div>
                    <div style="width:40px;height:40px;border-radius:50%;background:var(--card-border);overflow:hidden;flex-shrink:0;">${avatar}</div>
                    <div>
                        <div style="font-weight:600;color:var(--text-main);font-size:14px;">${u.name}${isMe?' <span style="font-size:11px;color:var(--accent-blue);background:rgba(59,130,246,0.15);padding:2px 6px;border-radius:8px;">You</span>':''}</div>
                        <div style="font-size:12px;color:var(--text-muted);">${u.region}</div>
                    </div>
                </div>
                <div style="text-align:right;">
                    <div style="color:var(--accent-green);font-weight:700;font-size:15px;">${u.score} pts</div>
                    <div style="font-size:12px;color:var(--text-muted);">${u.streak}d streak 🔥</div>
                </div>
            </div>`;
        }).join('');
    }

    // ─── Challenge UI ──────────────────────────────────────────────────────────
    const setupView  = document.getElementById('challenge-setup');
    const activeView = document.getElementById('active-challenge');
    const heroEl     = document.getElementById('challenge-status-hero');
    const titleEl    = document.getElementById('challenge-status-title');
    const descEl     = document.getElementById('challenge-status-desc');
    const statusEl   = document.getElementById('display-status');
    const dayProgEl  = document.getElementById('display-day-progress');
    const progFillEl = document.getElementById('display-progress-fill');
    const cancelBtn  = document.getElementById('cancel-challenge-btn');

    function updateChallengeUI() {
        const sStatus   = document.getElementById('settings-challenge-status');
        const sResetBtn = document.getElementById('reset-challenge-btn');
        const dashCh    = document.getElementById('dash-active-challenge');

        if (!currentChallenge) {
            if (sStatus)   sStatus.innerText     = 'None';
            if (sResetBtn) sResetBtn.style.display = 'block';
            if (dashCh)    dashCh.style.display  = 'none';
            if (setupView)  setupView.style.display  = 'flex';
            if (activeView) activeView.style.display = 'none';
            return;
        }

        if (sStatus)   sStatus.innerText     = currentChallenge.status;
        if (sResetBtn) sResetBtn.style.display = 'none';

        if (dashCh) {
            dashCh.style.display = 'block';
            const el = (id) => document.getElementById(id);
            el('dash-challenge-apps').innerText  = currentChallenge.apps.join(', ');
            el('dash-challenge-limit').innerText = currentChallenge.timeStr;
            el('dash-challenge-days').innerText  = `Day ${currentChallenge.currentDay} / ${currentChallenge.totalDays}`;
            const sBadge = el('dash-challenge-status');
            const colors = { Active: ['var(--accent-blue)','rgba(59,130,246,0.2)'], Failed: ['var(--accent-red)','rgba(239,68,68,0.2)'], Completed: ['var(--accent-green)','rgba(16,185,129,0.2)'] };
            const [c, bg] = colors[currentChallenge.status] || colors.Active;
            sBadge.style.color      = c;
            sBadge.style.background = bg;
            sBadge.innerText        = currentChallenge.status;
        }

        if (statusEl) statusEl.innerText = currentChallenge.status;
        if (dayProgEl) dayProgEl.innerText = `Day ${currentChallenge.currentDay} / ${currentChallenge.totalDays}`;
        if (progFillEl) progFillEl.style.width = `${((currentChallenge.currentDay-1)/currentChallenge.totalDays)*100}%`;

        if (setupView)  setupView.style.display  = 'none';
        if (activeView) activeView.style.display = 'block';

        document.getElementById('display-apps').innerText   = currentChallenge.apps.join(', ');
        document.getElementById('display-limit').innerText  = currentChallenge.timeStr;
        document.getElementById('display-amount').innerText = `₹${currentChallenge.amount||wallet.locked}`;

        if (currentChallenge.status === 'Active') {
            if (heroEl)    heroEl.className  = 'challenge-hero active-hero';
            if (titleEl)   titleEl.innerText = 'Challenge Active';
            if (descEl)    descEl.innerText  = 'Stay focused and keep your money.';
            if (statusEl)  statusEl.style.color  = 'var(--accent-blue)';
            if (progFillEl) progFillEl.style.backgroundColor = 'var(--accent-blue)';
            if (cancelBtn) cancelBtn.innerText = 'Cancel Challenge';
        } else if (currentChallenge.status === 'Failed') {
            if (heroEl)    heroEl.className  = 'challenge-hero failed-hero';
            if (titleEl)   titleEl.innerText = 'Challenge Failed';
            if (descEl)    descEl.innerText  = 'You crossed your limit. Try again.';
            if (statusEl)  statusEl.style.color  = 'var(--accent-red)';
            if (progFillEl) progFillEl.style.backgroundColor = 'var(--accent-red)';
            if (cancelBtn) cancelBtn.innerText = 'Retry Challenge';
        } else if (currentChallenge.status === 'Completed') {
            if (heroEl)    heroEl.className  = 'challenge-hero completed-hero';
            if (titleEl)   titleEl.innerText = 'Completed! 🎉';
            if (descEl)    descEl.innerText  = 'Great job! You stayed disciplined.';
            if (statusEl)  statusEl.style.color  = 'var(--accent-green)';
            if (progFillEl) { progFillEl.style.width='100%'; progFillEl.style.backgroundColor='var(--accent-green)'; }
            if (cancelBtn) cancelBtn.innerText = 'Start New Challenge';
        }
    }

    // ─── Empty States ──────────────────────────────────────────────────────────
    function showEmptyState(id) {
        if (id === 'analytics' && document.getElementById('analytics-chart')) {
            document.getElementById('analytics-chart').innerHTML = '<div style="margin:auto;color:var(--text-muted);">Failed to load data.</div>';
        }
        if (id === 'leaderboard') {
            const l = document.getElementById('leaderboard-content');
            if (l) l.innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-muted);">Failed to load leaderboard.</div>';
        }
    }

    // ─── Init ──────────────────────────────────────────────────────────────────
    setTimeout(async () => {
        try {
            // Load user profile first to get avatar etc.
            const userData = await apiFetch('/user');
            wallet       = userData.wallet       || wallet;
            transactions = userData.transactions || transactions;
            userProfile  = userData.profile      || {};
            updateWalletUI();
            updateProfileUI(userProfile);
        } catch(e) {}
        loadScreenData('dashboard');
    }, 100);

    // ─── Notifications ─────────────────────────────────────────────────────────
    function showNotification(type, title, message) {
        const container = document.getElementById('toast-container');
        if (!container) return;
        const toast = document.createElement('div');
        toast.className = 'toast';
        const icons = { warning:'⚠️', error:'🚨', success:'🎉', info:'🔔' };
        toast.innerHTML = `
            <div class="toast-icon">${icons[type]||'🔔'}</div>
            <div class="toast-content"><div class="toast-title">${title}</div><div class="toast-message">${message}</div></div>
            <button class="toast-close">&times;</button>`;
        container.appendChild(toast);
        requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add('show')));
        toast.querySelector('.toast-close').addEventListener('click', () => {
            toast.classList.remove('show'); setTimeout(() => toast.remove(), 300);
        });
        setTimeout(() => { if (toast.parentElement) { toast.classList.remove('show'); setTimeout(() => { if(toast.parentElement)toast.remove(); }, 300); } }, 4000);
    }

    // ─── Analytics Tabs ────────────────────────────────────────────────────────
    document.querySelectorAll('#analytics-tabs .tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('#analytics-tabs .tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            currentAnalyticsPeriod = tab.getAttribute('data-period');
            loadScreenData('analytics');
        });
    });

    // ─── Challenge Start Flow ──────────────────────────────────────────────────
    let pendingChallenge = null;
    let hasAcceptedTerms = false;

    const paymentModal     = document.getElementById('payment-modal');
    const confirmPayBtn    = document.getElementById('confirm-payment-btn');
    const cancelPayBtn     = document.getElementById('cancel-payment-btn');
    const termsCheckbox    = document.getElementById('terms-checkbox');
    const acceptTermsBtn   = document.getElementById('accept-terms-btn');
    const startBtn         = document.getElementById('start-challenge-btn');

    if (termsCheckbox && acceptTermsBtn) {
        termsCheckbox.addEventListener('change', e => {
            acceptTermsBtn.style.opacity       = e.target.checked ? '1'    : '0.5';
            acceptTermsBtn.style.pointerEvents = e.target.checked ? 'auto' : 'none';
        });
        acceptTermsBtn.addEventListener('click', () => {
            hasAcceptedTerms = true;
            screens.forEach(s => s.classList.remove('active'));
            document.getElementById('challenge').classList.add('active');
            updateNavUI('challenge');
            if (startBtn) startBtn.click();
        });
    }

    if (startBtn) {
        startBtn.addEventListener('click', () => {
            if (currentChallenge && currentChallenge.status === 'Active') {
                showNotification('warning', 'Already Active', 'A challenge is already running!'); return;
            }
            if (!hasAcceptedTerms) {
                navigateTo('terms'); return;
            }

            const selectedApps = Array.from(document.querySelectorAll('.app-checkbox input:checked')).map(cb => cb.value);
            const hours  = parseInt(document.getElementById('limit-hours').value)  || 0;
            const mins   = parseInt(document.getElementById('limit-mins').value)   || 0;
            const totalMins = (hours*60) + mins;
            const days   = parseInt(document.getElementById('challenge-days').value) || 15;
            const amount = parseInt(document.getElementById('challenge-amount').value) || 100;

            if (totalMins <= 0) { alert('Please set a valid time limit.'); return; }
            if (amount < 100)   { alert('Minimum challenge amount is ₹100'); return; }
            if (wallet.available < amount) { alert('Not enough available balance!'); return; }

            let timeStr = '';
            if (hours > 0) timeStr += `${hours}h `;
            if (mins  > 0 || hours === 0) timeStr += `${mins}m`;

            pendingChallenge = { apps: selectedApps, limitMins: totalMins, totalDays: days, currentDay: 1, amount, timeStr: timeStr.trim() };

            document.getElementById('pm-apps').innerText     = selectedApps.join(', ') || 'None';
            document.getElementById('pm-limit').innerText    = pendingChallenge.timeStr;
            document.getElementById('pm-duration').innerText = `${days} Days`;
            document.getElementById('pm-amount').innerText   = `₹${amount}`;
            confirmPayBtn.innerText  = `Confirm & Lock ₹${amount}`;
            confirmPayBtn.disabled   = false;
            paymentModal.style.display = 'flex';
        });
    }

    if (cancelPayBtn) cancelPayBtn.addEventListener('click', () => { paymentModal.style.display='none'; pendingChallenge=null; });

    if (confirmPayBtn) {
        confirmPayBtn.addEventListener('click', async () => {
            if (!pendingChallenge) return;
            confirmPayBtn.innerText  = 'Processing...';
            confirmPayBtn.disabled   = true;
            try {
                const res = await apiFetch('/challenge/start', 'POST', pendingChallenge);
                currentChallenge = res.challenge || { ...pendingChallenge, status:'Active' };
                wallet           = res.wallet       || wallet;
                transactions     = res.transactions || transactions;
                updateWalletUI();
                updateChallengeUI();
                paymentModal.style.display = 'none';
                pendingChallenge = null;
                showNotification('success', 'Challenge Started!', `₹${wallet.locked} is locked. Good luck!`);
            } catch(e) {
                confirmPayBtn.innerText = `Confirm & Lock ₹${pendingChallenge.amount}`;
                confirmPayBtn.disabled  = false;
            }
        });
    }

    if (cancelBtn) {
        cancelBtn.addEventListener('click', async () => {
            if (!currentChallenge) return;
            cancelBtn.disabled = true;
            try {
                if (currentChallenge.status === 'Failed') {
                    const res = await apiFetch('/challenge/retry', 'POST', { challengeId: currentChallenge.id });
                    currentChallenge = res.challenge || currentChallenge;
                    currentChallenge.status = 'Active';
                    updateChallengeUI();
                    showNotification('success', 'Challenge Restarted', 'Good luck!');
                } else if (currentChallenge.status === 'Active') {
                    const res = await apiFetch('/challenge/quit', 'POST', { challengeId: currentChallenge.id });
                    wallet       = res.wallet       || wallet;
                    transactions = res.transactions || transactions;
                    showNotification('warning', 'Challenge Cancelled', '50% of locked amount deducted.');
                    updateWalletUI();
                    currentChallenge = null;
                    updateChallengeUI();
                } else {
                    currentChallenge = null;
                    updateChallengeUI();
                }
            } catch(e) {
            } finally {
                cancelBtn.disabled = false;
            }
        });
    }

    // ─── Profile Edit Modal ─────────────────────────────────────────────────────
    const profileModal      = document.getElementById('profile-modal');
    const closeProfileModal = document.getElementById('close-profile-modal');
    const editProfileBtn    = document.getElementById('edit-profile-btn');
    const saveProfileBtn    = document.getElementById('save-profile-btn');
    const changePhotoBtn    = document.getElementById('change-photo-btn');
    const photoInput        = document.getElementById('profile-photo-input');
    const photoPreview      = document.getElementById('profile-photo-preview');

    let pendingPhotoBase64 = null;

    if (editProfileBtn) {
        editProfileBtn.addEventListener('click', () => {
            // Pre-fill form
            document.getElementById('edit-name').value  = userProfile.name  || '';
            document.getElementById('edit-email').value = userProfile.email || '';
            document.getElementById('edit-phone').value = userProfile.phone || '';
            document.getElementById('edit-city').value  = userProfile.city  || '';
            document.getElementById('edit-bio').value   = userProfile.bio   || '';
            // Photo preview
            const img  = document.getElementById('profile-photo-img');
            const emoji= document.getElementById('profile-photo-emoji');
            if (userProfile.photoUrl && img) {
                img.src = userProfile.photoUrl;
                img.style.display   = 'block';
                emoji.style.display = 'none';
            } else if (img) {
                img.style.display   = 'none';
                emoji.style.display = 'block';
            }
            pendingPhotoBase64 = null;
            profileModal.style.display = 'flex';
        });
    }

    if (closeProfileModal) closeProfileModal.addEventListener('click', () => { profileModal.style.display='none'; });

    if (changePhotoBtn && photoInput) {
        changePhotoBtn.addEventListener('click', () => photoInput.click());
        photoInput.addEventListener('change', e => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                pendingPhotoBase64 = ev.target.result;
                const img   = document.getElementById('profile-photo-img');
                const emoji = document.getElementById('profile-photo-emoji');
                if (img) { img.src = pendingPhotoBase64; img.style.display='block'; }
                if (emoji) emoji.style.display='none';
            };
            reader.readAsDataURL(file);
        });
    }

    if (saveProfileBtn) {
        saveProfileBtn.addEventListener('click', async () => {
            saveProfileBtn.innerText  = 'Saving...';
            saveProfileBtn.disabled   = true;
            try {
                const body = {
                    name:     document.getElementById('edit-name').value.trim(),
                    email:    document.getElementById('edit-email').value.trim(),
                    phone:    document.getElementById('edit-phone').value.trim(),
                    city:     document.getElementById('edit-city').value.trim(),
                    bio:      document.getElementById('edit-bio').value.trim(),
                };
                if (pendingPhotoBase64) body.photoUrl = pendingPhotoBase64;

                const res = await apiFetch('/user/profile', 'PUT', body);
                if (res.profile) {
                    userProfile = { ...userProfile, ...res.profile };
                    updateProfileUI(userProfile);
                }
                profileModal.style.display = 'none';
                showNotification('success', 'Profile Updated', 'Your changes have been saved.');
            } catch(e) {
                showNotification('error', 'Save Failed', 'Could not save profile.');
            } finally {
                saveProfileBtn.innerText = 'Save Changes';
                saveProfileBtn.disabled  = false;
            }
        });
    }

    // Click avatar in settings to open edit
    const settingsAvatar = document.getElementById('settings-avatar');
    if (settingsAvatar && editProfileBtn) settingsAvatar.addEventListener('click', () => editProfileBtn.click());

    // Nav profile pic → go to settings
    const navProfilePic = document.getElementById('nav-profile-pic');
    if (navProfilePic) navProfilePic.addEventListener('click', () => navigateTo('settings'));

    // ─── Screen Time / UsageStatsManager ───────────────────────────────────────
    const requestPermBtn = document.getElementById('request-permission-btn');
    const grantPermBtn   = document.getElementById('grant-permission-btn');

    async function checkPermission() {
        try {
            const data = await apiFetch('/user/screentime/permission');
            userProfile.screenTimePermissionGranted = data.granted;
            userProfile.lastScreenTimeSync = data.lastSync;
            updateProfileUI(userProfile);
        } catch(e) {}
    }

    if (requestPermBtn) {
        requestPermBtn.addEventListener('click', async () => {
            // On a real Android WebView, trigger native bridge call:
            // window.Android && window.Android.requestUsagePermission()
            showNotification('info', 'Grant Permission', 'Go to Settings → Apps → Special App Access → Usage Access → Enable Level Up');
            // Simulate permission check after user interaction
            setTimeout(checkPermission, 2000);
        });
    }

    if (grantPermBtn) grantPermBtn.addEventListener('click', () => { if(requestPermBtn) requestPermBtn.click(); });

    // ─── Settings Actions ──────────────────────────────────────────────────────
    const deleteDataBtn        = document.getElementById('delete-data-btn');
    const resetChallengeBtn    = document.getElementById('reset-challenge-btn');
    const viewTransactionsBtn  = document.getElementById('view-transactions-btn');
    const themeToggle          = document.getElementById('theme-toggle');
    const notifToggle          = document.getElementById('notif-toggle');
    const limitAlertToggle     = document.getElementById('limit-alert-toggle');

    if (deleteDataBtn) {
        deleteDataBtn.addEventListener('click', async () => {
            if (!confirm('Delete ALL your data? This cannot be undone.')) return;
            try {
                await apiFetch('/user/data', 'DELETE');
                showNotification('success', 'Data Deleted', 'All your data has been cleared.');
                loadScreenData('dashboard');
            } catch(e) {}
        });
    }

    if (resetChallengeBtn) {
        resetChallengeBtn.addEventListener('click', async () => {
            try { await apiFetch('/challenge/reset', 'POST'); showNotification('success','Reset','Challenge data reset.'); } catch(e) {}
        });
    }

    if (viewTransactionsBtn) {
        const txModal   = document.getElementById('transaction-modal');
        const closeTxBtn = document.getElementById('close-transaction-btn');
        const txList    = document.getElementById('transaction-list');

        viewTransactionsBtn.addEventListener('click', () => {
            txList.innerHTML = '';
            if (transactions.length === 0) {
                txList.innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:20px;">No transactions yet.</div>';
            } else {
                [...transactions].reverse().forEach(t => {
                    const colors = { Locked:'var(--accent-amber)', Unlocked:'var(--accent-green)', Deducted:'var(--accent-red)' };
                    const signs  = { Locked:'-₹', Unlocked:'+₹', Deducted:'-₹' };
                    const el = document.createElement('div');
                    el.className = 'challenge-card active-detail-card';
                    el.style.padding = '12px 16px';
                    el.innerHTML = `
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                            <span style="font-weight:600;font-size:14px;">${t.type}</span>
                            <span style="font-weight:700;color:${colors[t.type]||'var(--text-main)'};">${signs[t.type]||''}${t.amount}</span>
                        </div>
                        <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);">
                            <span>${t.reason}</span><span>${t.date}</span>
                        </div>`;
                    txList.appendChild(el);
                });
            }
            txModal.style.display = 'flex';
        });

        if (closeTxBtn) closeTxBtn.addEventListener('click', () => { txModal.style.display='none'; });
    }

    if (themeToggle) {
        themeToggle.addEventListener('change', async e => {
            document.querySelector('.mobile-container').classList.toggle('light-theme', e.target.checked);
            try { await apiFetch('/user/profile','PUT',{preferences:{darkMode:!e.target.checked}}); } catch(e_){}
        });
    }

    if (notifToggle) {
        notifToggle.addEventListener('change', async e => {
            try { await apiFetch('/user/profile','PUT',{preferences:{notificationsEnabled:e.target.checked}}); } catch(e_){}
        });
    }
    if (limitAlertToggle) {
        limitAlertToggle.addEventListener('change', async e => {
            try { await apiFetch('/user/profile','PUT',{preferences:{limitAlertsEnabled:e.target.checked}}); } catch(e_){}
        });
    }

    // ─── Chatbot ───────────────────────────────────────────────────────────────
    const chatbotFab   = document.getElementById('chatbot-fab');
    const chatbotModal = document.getElementById('chatbot-modal');
    const closeChatbot = document.getElementById('close-chatbot');
    const sendBtn      = document.getElementById('chatbot-send-btn');
    const chatInput    = document.getElementById('chatbot-input');
    const chatMessages = document.getElementById('chatbot-messages');

    if (chatbotFab && chatbotModal) {
        chatbotFab.addEventListener('click', () => { chatbotModal.style.display = chatbotModal.style.display==='none'?'flex':'none'; });
        closeChatbot.addEventListener('click', () => { chatbotModal.style.display='none'; });

        const handleSend = () => {
            const text = chatInput.value.trim();
            if (!text) return;
            const userMsg = document.createElement('div');
            userMsg.className = 'message user';
            userMsg.innerText = text;
            chatMessages.appendChild(userMsg);
            chatInput.value = '';
            chatMessages.scrollTop = chatMessages.scrollHeight;
            setTimeout(() => {
                const botMsg = document.createElement('div');
                botMsg.className = 'message bot';
                botMsg.innerText = "I'm your Level Up assistant! Check your dashboard for real-time screen time data.";
                chatMessages.appendChild(botMsg);
                chatMessages.scrollTop = chatMessages.scrollHeight;
            }, 600);
        };

        sendBtn.addEventListener('click', handleSend);
        chatInput.addEventListener('keypress', e => { if(e.key==='Enter') handleSend(); });
    }
});