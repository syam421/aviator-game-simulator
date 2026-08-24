// --- State Management ---
const AppState = {
    user: null,
    theme: 'light',
    history: [],
    
    // Game variables
    isPlaying: false,
    currentMultiplier: 1.00,
    crashPoint: 0,
    currentBet: 0,
    gameInterval: null
};

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    
    // Determine which page we are on
    const path = window.location.pathname;
    
    if (path.includes('login.html')) {
        setupLogin();
    } else if (path.includes('signup.html')) {
        setupSignup();
    } else if (path.includes('game.html')) {
        checkAuth(); // Protect game page
        setupGameDashboard();
    }
});

// --- Theme Logic ---
function initTheme() {
    const savedTheme = localStorage.getItem('aviator_theme') || 'light';
    setTheme(savedTheme);
    
    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            const newTheme = AppState.theme === 'light' ? 'dark' : 'light';
            setTheme(newTheme);
        });
    }
}

function setTheme(theme) {
    AppState.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('aviator_theme', theme);
    
    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle) {
        themeToggle.innerHTML = theme === 'light' ? '🌙' : '☀';
    }
}

// --- Auth Logic ---
function normalizePhone(raw) {
    let digits = raw.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) {
        digits = digits.slice(2);
    } else if (digits.length === 11 && digits.startsWith('0')) {
        digits = digits.slice(1);
    }
    return digits;
}

function setupLogin() {
    const form = document.getElementById('loginForm');
    const errorMsg = document.getElementById('loginError');

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        errorMsg.textContent = '';

        const name = document.getElementById('loginName').value.trim();
        const phone = normalizePhone(document.getElementById('loginPhone').value);

        if (!name) {
            errorMsg.textContent = 'Please enter your name.';
            return;
        }
        if (phone.length !== 10) {
            errorMsg.textContent = 'Please enter a valid 10-digit phone number.';
            return;
        }

        // Retrieve user from local storage
        const users = JSON.parse(localStorage.getItem('aviator_users') || '{}');
        const storedUser = users[phone];

        if (storedUser && storedUser.name.toLowerCase() === name.toLowerCase()) {
            // Login successful
            localStorage.setItem('aviator_currentUser', phone);
            window.location.href = 'game.html';
        } else {
            errorMsg.textContent = 'Invalid credentials. Please sign up if you do not have an account.';
        }
    });
}

function setupSignup() {
    const form = document.getElementById('signupForm');
    const errorMsg = document.getElementById('signupError');

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        errorMsg.textContent = '';

        const name = document.getElementById('signupName').value.trim();
        const phone = normalizePhone(document.getElementById('signupPhone').value);

        if (!name) {
            errorMsg.textContent = 'Please enter your name.';
            return;
        }
        if (phone.length !== 10) {
            errorMsg.textContent = 'Please enter a valid 10-digit phone number.';
            return;
        }

        const users = JSON.parse(localStorage.getItem('aviator_users') || '{}');

        if (users[phone]) {
            errorMsg.textContent = 'Account already exists with this phone number. Please login.';
            return;
        }

        // Create new user profile with demo balance
        users[phone] = {
            name: name,
            phone: phone,
            balance: 1000.00,
            totalGames: 0,
            totalWins: 0,
            totalLosses: 0,
            history: []
        };

        localStorage.setItem('aviator_users', JSON.stringify(users));
        localStorage.setItem('aviator_currentUser', phone);

        // Redirect to game
        window.location.href = 'game.html';
    });
}

function checkAuth() {
    const currentUserPhone = localStorage.getItem('aviator_currentUser');
    if (!currentUserPhone) {
        window.location.href = 'login.html';
        return;
    }
    
    const users = JSON.parse(localStorage.getItem('aviator_users') || '{}');
    AppState.user = users[currentUserPhone];
    
    if (!AppState.user) {
        // Data corrupted or lost
        localStorage.removeItem('aviator_currentUser');
        window.location.href = 'login.html';
    }
}

function saveUser() {
    if (!AppState.user) return;
    const users = JSON.parse(localStorage.getItem('aviator_users') || '{}');
    users[AppState.user.phone] = AppState.user;
    localStorage.setItem('aviator_users', JSON.stringify(users));
}

// --- Dashboard Logic ---
function setupGameDashboard() {
    // Nav Navigation
    const navButtons = document.querySelectorAll('.nav-item');
    const tabContents = document.querySelectorAll('.tab-content');
    
    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove active class
            navButtons.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            // Add active class
            btn.classList.add('active');
            const targetId = btn.getAttribute('data-target');
            document.getElementById(targetId).classList.add('active');
            
            // Refresh specific tabs if needed
            if(targetId === 'profile-section') updateProfileUI();
            if(targetId === 'history-section') updateHistoryUI();
        });
    });
    
    // Logout
    document.getElementById('logoutBtn').addEventListener('click', () => {
        if (AppState.isPlaying) {
            alert("Please wait for the round to finish before logging out.");
            return;
        }
        localStorage.removeItem('aviator_currentUser');
        window.location.href = 'login.html';
    });
    
    // Game Controls
    document.getElementById('startBtn').addEventListener('click', startGame);
    document.getElementById('cashoutBtn').addEventListener('click', cashOut);
    
    // Initial UI Update
    updateHeaderUI();
    updateProfileUI();
    updateHistoryUI();
}

function updateHeaderUI() {
    document.getElementById('displayUserName').textContent = AppState.user.name;
    document.getElementById('displayBalance').textContent = AppState.user.balance.toFixed(2);
}

function updateProfileUI() {
    document.getElementById('profileName').textContent = AppState.user.name;
    document.getElementById('profilePhone').textContent = AppState.user.phone;
    document.getElementById('profileBalance').textContent = AppState.user.balance.toFixed(2);
    document.getElementById('profileTotalGames').textContent = AppState.user.totalGames;
    document.getElementById('profileTotalWins').textContent = AppState.user.totalWins;
    document.getElementById('profileTotalLosses').textContent = AppState.user.totalLosses;
}

function updateHistoryUI() {
    const tbody = document.getElementById('historyTableBody');
    const emptyMsg = document.getElementById('emptyHistoryMsg');
    
    tbody.innerHTML = '';
    
    if (!AppState.user.history || AppState.user.history.length === 0) {
        emptyMsg.style.display = 'block';
        return;
    }
    
    emptyMsg.style.display = 'none';
    
    // Sort history by round number descending (newest first)
    // Assuming history is appended, we can just reverse a copy
    const reversedHistory = [...AppState.user.history].reverse();
    
    reversedHistory.forEach(record => {
        const tr = document.createElement('tr');
        
        const isWin = record.result === 'Win';
        const resultBadge = `<span class="${isWin ? 'badge-win' : 'badge-loss'}">${record.result}</span>`;
        const profitClass = isWin ? 'text-success' : 'text-danger';
        const profitPrefix = isWin ? '+' : '-';
        
        tr.innerHTML = `
            <td>#${record.round.toString().padStart(3, '0')}</td>
            <td>₹${record.bet.toFixed(2)}</td>
            <td>${record.crashMultiplier.toFixed(2)}x</td>
            <td>${resultBadge}</td>
            <td class="${profitClass} font-bold">${profitPrefix}₹${Math.abs(record.profit).toFixed(2)}</td>
        `;
        tbody.appendChild(tr);
    });
}

// --- Game Engine ---
function generateCrashPoint() {
    // Generate a random crash point. 
    // Heavily weighted towards lower multipliers for simulation realism.
    // 1% chance of instant crash at 1.00x
    const rand = Math.random();
    if (rand < 0.01) return 1.00;
    
    // E = 100 / (100 - X) where X is a random number from 0-99
    // This creates a distribution where high numbers are rare
    const e = 100 / (100 - (Math.random() * 99));
    
    // Cap it at a max value for demo purposes, say 50x
    return Math.min(e, 50.0);
}

function startGame() {
    if (AppState.isPlaying) return;
    
    const betInput = document.getElementById('betAmount');
    const betAmount = parseFloat(betInput.value);
    
    // Validation
    if (isNaN(betAmount) || betAmount <= 0) {
        alert("Please enter a valid bet amount.");
        return;
    }
    
    if (betAmount > AppState.user.balance) {
        alert("Insufficient virtual balance.");
        return;
    }
    
    // Deduct bet and update state
    AppState.currentBet = betAmount;
    AppState.user.balance -= betAmount;
    saveUser();
    updateHeaderUI();
    
    // UI Updates
    document.getElementById('startBtn').disabled = true;
    document.getElementById('cashoutBtn').disabled = false;
    betInput.disabled = true;
    
    const display = document.getElementById('multiplierDisplay');
    const status = document.getElementById('gameStatus');
    const plane = document.getElementById('planeVisual');
    
    display.classList.remove('crashing');
    display.style.color = 'var(--multiplier-color)';
    status.textContent = 'Round active...';
    
    // Reset Plane position
    plane.style.bottom = '20px';
    plane.style.left = '20px';
    plane.style.transform = 'rotate(0deg)';
    
    // Setup round mechanics
    AppState.isPlaying = true;
    AppState.currentMultiplier = 1.00;
    AppState.crashPoint = generateCrashPoint();
    
    // Animation loop variables
    let startTime = performance.now();
    
    function gameLoop(timestamp) {
        if (!AppState.isPlaying) return;
        
        const elapsed = (timestamp - startTime) / 1000; // seconds
        
        // Multiplier formula: grows exponentially over time
        // e.g., 1.00 + (elapsed ^ 1.5) / factor
        AppState.currentMultiplier = 1.00 + Math.pow(elapsed, 1.2) * 0.1;
        
        // Update display
        display.textContent = AppState.currentMultiplier.toFixed(2) + 'x';
        
        // Animate plane vaguely up and right
        const xPos = Math.min(elapsed * 20, 80) + 20; // max ~80%
        const yPos = Math.min(elapsed * 15, 60) + 20; // max ~60%
        plane.style.left = xPos + '%';
        plane.style.bottom = yPos + '%';
        // Gentle rotation
        plane.style.transform = `rotate(${Math.min(elapsed * -5, -20)}deg)`;
        
        // Check for crash
        if (AppState.currentMultiplier >= AppState.crashPoint) {
            crash();
        } else {
            AppState.gameInterval = requestAnimationFrame(gameLoop);
        }
    }
    
    // Start loop
    AppState.gameInterval = requestAnimationFrame(gameLoop);
}

function cashOut() {
    if (!AppState.isPlaying) return;
    
    // Stop game loop for this user, but show it continuing (simulating multiplayer)? 
    // For simplicity, we just end the round and show they cashed out, but animation stops.
    // Let's stop the animation immediately on cashout for this simple demo.
    cancelAnimationFrame(AppState.gameInterval);
    AppState.isPlaying = false;
    
    const winAmount = AppState.currentBet * AppState.currentMultiplier;
    const profit = winAmount - AppState.currentBet;
    
    AppState.user.balance += winAmount;
    AppState.user.totalGames += 1;
    AppState.user.totalWins += 1;
    
    recordHistory('Win', profit);
    
    // UI Updates
    document.getElementById('startBtn').disabled = false;
    document.getElementById('cashoutBtn').disabled = true;
    document.getElementById('betAmount').disabled = false;
    
    document.getElementById('gameStatus').innerHTML = `You cashed out at <span class="text-success font-bold">${AppState.currentMultiplier.toFixed(2)}x</span><br>Won: ₹${winAmount.toFixed(2)}`;
    
    saveUser();
    updateHeaderUI();
}

function crash() {
    cancelAnimationFrame(AppState.gameInterval);
    AppState.isPlaying = false;
    
    // Multiplier hit the crash point exactly
    const finalMultiplier = AppState.crashPoint;
    const display = document.getElementById('multiplierDisplay');
    const plane = document.getElementById('planeVisual');
    
    display.textContent = finalMultiplier.toFixed(2) + 'x';
    display.classList.add('crashing');
    
    // Plane crash animation
    plane.style.transform = 'rotate(90deg) translateY(50px)';
    plane.style.opacity = '0';
    setTimeout(() => { plane.style.opacity = '0.5'; }, 1000); // reset opacity later
    
    document.getElementById('gameStatus').innerHTML = `<span class="text-danger font-bold">Crashed at ${finalMultiplier.toFixed(2)}x</span><br>You lost your bet.`;
    
    AppState.user.totalGames += 1;
    AppState.user.totalLosses += 1;
    
    recordHistory('Loss', -AppState.currentBet);
    
    // UI Updates
    document.getElementById('startBtn').disabled = false;
    document.getElementById('cashoutBtn').disabled = true;
    document.getElementById('betAmount').disabled = false;
    
    saveUser();
    updateHeaderUI();
}

function recordHistory(result, profit) {
    if (!AppState.user.history) AppState.user.history = [];
    
    AppState.user.history.push({
        round: AppState.user.history.length + 1,
        bet: AppState.currentBet,
        crashMultiplier: AppState.currentMultiplier,
        result: result,
        profit: profit
    });
    
    // Keep history manageable
    if (AppState.user.history.length > 50) {
        AppState.user.history.shift(); 
    }
}
