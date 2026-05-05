const API_BASE = window.location.origin + '/api';
let token = localStorage.getItem('token');
let currentUser = localStorage.getItem('username');
let highestScore = parseInt(localStorage.getItem('highestScore') || 0);

// DOM元素
const authScreen = document.getElementById('authScreen');
const gameScreen = document.getElementById('gameScreen');
const loginTab = document.getElementById('loginTab');
const registerTab = document.getElementById('registerTab');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const loginError = document.getElementById('loginError');
const registerError = document.getElementById('registerError');
const currentUsername = document.getElementById('currentUsername');
const highestScoreEl = document.getElementById('highestScore');
const currentScoreEl = document.getElementById('currentScore');
const startBtn = document.getElementById('startBtn');
const rankBtn = document.getElementById('rankBtn');
const logoutBtn = document.getElementById('logoutBtn');
const rankModal = document.getElementById('rankModal');
const closeRankBtn = document.getElementById('closeRankBtn');
const rankList = document.getElementById('rankList');
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// 游戏配置
const GAME_WIDTH = canvas.width;
const GAME_HEIGHT = canvas.height;
const LANE_COUNT = 4;
const LANE_WIDTH = GAME_WIDTH / LANE_COUNT;
const TURKEY_WIDTH = 60;
const TURKEY_HEIGHT = 60;
const OBSTACLE_WIDTH = 50;
const OBSTACLE_HEIGHT = 50;
const GAME_SPEED = 5;
let gameRunning = false;
let score = 0;
let gameInterval;
let ws;

// 游戏对象
let turkey = {
    x: 1 * LANE_WIDTH + (LANE_WIDTH - TURKEY_WIDTH) / 2,
    lane: 1,
    y: GAME_HEIGHT - TURKEY_HEIGHT - 20,
    width: TURKEY_WIDTH,
    height: TURKEY_HEIGHT
};
let obstacles = [];

// 标签切换
loginTab.addEventListener('click', () => {
    loginTab.classList.add('text-orange-600', 'border-orange-600');
    loginTab.classList.remove('text-gray-500', 'border-gray-200');
    registerTab.classList.remove('text-orange-600', 'border-orange-600');
    registerTab.classList.add('text-gray-500', 'border-gray-200');
    loginForm.classList.remove('hide');
    registerForm.classList.add('hide');
});

registerTab.addEventListener('click', () => {
    registerTab.classList.add('text-orange-600', 'border-orange-600');
    registerTab.classList.remove('text-gray-500', 'border-gray-200');
    loginTab.classList.remove('text-orange-600', 'border-orange-600');
    loginTab.classList.add('text-gray-500', 'border-gray-200');
    registerForm.classList.remove('hide');
    loginForm.classList.add('hide');
});

// 登录
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    
    // 前端表单验证
    if (!username || !password) {
        loginError.textContent = '用户名和密码不能为空';
        loginError.classList.remove('hide');
        return;
    }
    
    loginError.classList.add('hide');
    
    try {
        const res = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (res.ok) {
            token = data.access_token;
            currentUser = data.username;
            highestScore = data.highest_score;
            try {
                localStorage.setItem('token', token);
                localStorage.setItem('username', currentUser);
                localStorage.setItem('highestScore', highestScore);
            } catch (storageErr) {
                loginError.textContent = '浏览器存储功能被禁用，请开启后重试';
                loginError.classList.remove('hide');
                return;
            }
            showGameScreen();
        } else {
            loginError.textContent = data.detail || '用户名或密码错误';
            loginError.classList.remove('hide');
        }
    } catch (err) {
        loginError.textContent = '网络错误，请检查网络连接后重试';
        loginError.classList.remove('hide');
    }
});

// 注册
registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('registerUsername').value.trim();
    const password = document.getElementById('registerPassword').value;
    
    // 前端表单验证
    if (username.length < 2 || username.length > 20) {
        registerError.textContent = '用户名长度必须在2-20位之间';
        registerError.classList.remove('hide');
        return;
    }
    if (password.length < 3 || password.length > 20) {
        registerError.textContent = '密码长度必须在3-20位之间';
        registerError.classList.remove('hide');
        return;
    }
    
    registerError.classList.add('hide');
    
    try {
        const res = await fetch(`${API_BASE}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (res.ok) {
            token = data.access_token;
            currentUser = data.username;
            highestScore = data.highest_score;
            try {
                localStorage.setItem('token', token);
                localStorage.setItem('username', currentUser);
                localStorage.setItem('highestScore', highestScore);
            } catch (storageErr) {
                registerError.textContent = '浏览器存储功能被禁用，请开启后重试';
                registerError.classList.remove('hide');
                return;
            }
            showGameScreen();
        } else {
            registerError.textContent = data.detail || '注册失败，请重试';
            registerError.classList.remove('hide');
        }
    } catch (err) {
        registerError.textContent = '网络错误，请检查网络连接后重试';
        registerError.classList.remove('hide');
    }
});

// 显示游戏界面
function showGameScreen() {
    authScreen.classList.add('hide');
    gameScreen.classList.remove('hide');
    currentUsername.textContent = currentUser;
    highestScoreEl.textContent = highestScore;
    initWebSocket();
    drawGame();
}

// 退出登录
logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    localStorage.removeItem('highestScore');
    token = null;
    currentUser = null;
    if (ws) ws.close();
    gameScreen.classList.add('hide');
    authScreen.classList.remove('hide');
    if (gameRunning) stopGame();
});

// 排行榜
rankBtn.addEventListener('click', async () => {
    try {
        const res = await fetch(`${API_BASE}/game/rank`);
        const ranks = await res.json();
        rankList.innerHTML = '';
        ranks.forEach((rank, index) => {
            const item = document.createElement('div');
            item.className = 'flex justify-between items-center p-3 border-b border-gray-200';
            item.innerHTML = `
                <div class="flex items-center">
                    <span class="font-bold text-orange-600 mr-3">${index + 1}</span>
                    <span>${rank.username}</span>
                </div>
                <span class="font-semibold">${rank.score} 分</span>
            `;
            rankList.appendChild(item);
        });
        rankModal.classList.remove('hide');
    } catch (err) {
        alert('获取排行榜失败');
    }
});

closeRankBtn.addEventListener('click', () => {
    rankModal.classList.add('hide');
});

// WebSocket连接
function initWebSocket() {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${wsProtocol}//${window.location.host}/ws/game`);
    
    ws.onopen = () => {
        console.log('WebSocket连接成功');
    };
    
    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'obstacles' && gameRunning) {
            data.data.forEach(obs => {
                obstacles.push({
                    type: obs.type,
                    x: obs.x * LANE_WIDTH + (LANE_WIDTH - OBSTACLE_WIDTH) / 2,
                    y: -OBSTACLE_HEIGHT - obs.y * 100,
                    width: OBSTACLE_WIDTH,
                    height: OBSTACLE_HEIGHT
                });
            });
        }
    };
    
    ws.onerror = (err) => {
        console.error('WebSocket错误:', err);
    };
}

// 绘制火鸡
function drawTurkey() {
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(turkey.x, turkey.y, turkey.width, turkey.height);
    ctx.fillStyle = '#FF6347';
    ctx.beginPath();
    ctx.arc(turkey.x + turkey.width/2, turkey.y + 20, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFD700';
    ctx.fillRect(turkey.x + 10, turkey.y + 40, 15, 15);
    ctx.fillRect(turkey.x + 35, turkey.y + 40, 15, 15);
}

// 绘制障碍物
function drawObstacles() {
    obstacles.forEach(obs => {
        switch(obs.type) {
            case 'waiter': ctx.fillStyle = '#1E90FF'; break;
            case 'guest': ctx.fillStyle = '#32CD32'; break;
            case 'sauce': ctx.fillStyle = '#FF4500'; break;
            case 'pot': ctx.fillStyle = '#808080'; break;
            case 'fire': ctx.fillStyle = '#FF0000'; break;
        }
        ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
    });
}

// 绘制跑道
function drawLanes() {
    ctx.strokeStyle = '#8B4513';
    ctx.lineWidth = 3;
    for (let i = 1; i < LANE_COUNT; i++) {
        ctx.beginPath();
        ctx.moveTo(i * LANE_WIDTH, 0);
        ctx.lineTo(i * LANE_WIDTH, GAME_HEIGHT);
        ctx.stroke();
    }
}

// 碰撞检测
function checkCollision() {
    for (let obs of obstacles) {
        if (turkey.x < obs.x + obs.width &&
            turkey.x + turkey.width > obs.x &&
            turkey.y < obs.y + obs.height &&
            turkey.y + turkey.height > obs.y) {
            return true;
        }
    }
    return false;
}

// 更新游戏
function updateGame() {
    // 更新障碍物位置
    obstacles = obstacles.filter(obs => obs.y < GAME_HEIGHT);
    obstacles.forEach(obs => {
        obs.y += GAME_SPEED;
    });
    
    // 随机生成新障碍物
    if (Math.random() < 0.02 && ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'get_obstacles' }));
    }
    
    // 检测碰撞
    if (checkCollision()) {
        endGame();
        return;
    }
    
    // 增加分数
    score += 1;
    currentScoreEl.textContent = score;
}

// 绘制游戏
function drawGame() {
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    drawLanes();
    drawTurkey();
    drawObstacles();
}

// 游戏循环
function gameLoop() {
    updateGame();
    drawGame();
}

// 开始游戏
startBtn.addEventListener('click', () => {
    if (!gameRunning) {
        startGame();
    }
});

function startGame() {
    gameRunning = true;
    score = 0;
    currentScoreEl.textContent = '0';
    obstacles = [];
    turkey.lane = 1;
    turkey.x = 1 * LANE_WIDTH + (LANE_WIDTH - TURKEY_WIDTH) / 2;
    startBtn.textContent = '游戏进行中...';
    startBtn.disabled = true;
    gameInterval = setInterval(gameLoop, 1000 / 60);
}

// 结束游戏
async function endGame() {
    gameRunning = false;
    clearInterval(gameInterval);
    startBtn.textContent = '重新开始';
    startBtn.disabled = false;
    
    // 提交分数
    try {
        await fetch(`${API_BASE}/game/score`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ score })
        });
        if (score > highestScore) {
            highestScore = score;
            highestScoreEl.textContent = highestScore;
            localStorage.setItem('highestScore', highestScore);
            alert(`游戏结束！你获得了 ${score} 分，创造了新记录！`);
        } else {
            alert(`游戏结束！你获得了 ${score} 分，最高记录是 ${highestScore} 分`);
        }
    } catch (err) {
        alert(`游戏结束！你获得了 ${score} 分，分数提交失败`);
    }
}

function stopGame() {
    gameRunning = false;
    clearInterval(gameInterval);
    startBtn.textContent = '开始游戏';
    startBtn.disabled = false;
}

// 键盘控制
document.addEventListener('keydown', (e) => {
    if (!gameRunning) return;
    
    if (e.key === 'ArrowLeft' && turkey.lane > 0) {
        turkey.lane--;
        turkey.x = turkey.lane * LANE_WIDTH + (LANE_WIDTH - TURKEY_WIDTH) / 2;
    } else if (e.key === 'ArrowRight' && turkey.lane < LANE_COUNT - 1) {
        turkey.lane++;
        turkey.x = turkey.lane * LANE_WIDTH + (LANE_WIDTH - TURKEY_WIDTH) / 2;
    }
    drawGame();
});

// 自动登录
if (token && currentUser) {
    showGameScreen();
}
