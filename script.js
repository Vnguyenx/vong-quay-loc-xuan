/**
 * ============================================================
 * VÒNG QUAY LỘC XUÂN 2026 – script.js
 * Vanilla JS | No external libraries
 * ============================================================
 *
 *  ── Hệ tọa độ canvas ──
 *  arc() bắt đầu từ 3h (0 rad), tăng theo chiều kim đồng hồ.
 *  Mũi tên cố định ở trên cùng = 12h = -π/2 rad (= 270°).
 *
 *  Khi wheel xoay góc `wheelAngle`, tâm segment i nằm tại:
 *     midAngle = wheelAngle + i*SLICE + SLICE/2
 *  Để segment i trùng mũi tên (-π/2):
 *     wheelAngle = -π/2 - i*SLICE - SLICE/2
 *
 *  → calcFinalAngle(i) tính góc đích chính xác rồi cộng thêm
 *    5-7 vòng đầy để animation trông mượt.
 * ============================================================
 */

/* ── 1. CONFIG PHẦN THƯỞNG ──────────────────────────────── */
const SEGMENTS = [
    { label: '10.000đ',  value: 10000,  type: 'money',      weight: 60, color: '#C0392B', altColor: '#922B21', textColor: '#FFD700', icon: '💰' },
    { label: '20.000đ',  value: 20000,  type: 'money',      weight: 20, color: '#D4A017', altColor: '#B8860B', textColor: '#7B1A0A', icon: '💵' },
    { label: '50.000đ',  value: 50000,  type: 'money',      weight:  16, color: '#C0392B', altColor: '#7B241C', textColor: '#FFD700', icon: '🎁' },
    { label: '100.000đ', value: 100000, type: 'money',      weight:  1, color: '#FF8C00', altColor: '#CC7000', textColor: '#FFFFFF', icon: '🏆' },
    { label: 'DOUBLE',   value: 0,      type: 'double',     weight:  1, color: '#8B0000', altColor: '#5A0000', textColor: '#FFD700', icon: '✨' },
    { label: '+1 LƯỢT',  value: 0,      type: 'extra_spin', weight:  1, color: '#1A6B3A', altColor: '#0F4A27', textColor: '#FFFFFF', icon: '🎡' },
    { label: 'MẤT LƯỢT', value: 0,     type: 'lose_turn',  weight:  1, color: '#4A4A4A', altColor: '#2E2E2E', textColor: '#CCCCCC', icon: '💨' },
];

const TOTAL_WEIGHT = SEGMENTS.reduce((s, seg) => s + seg.weight, 0); // = 100
const NUM_SEG      = SEGMENTS.length;
const SLICE        = (2 * Math.PI) / NUM_SEG;   // góc mỗi slice (radian)
const POINTER_ANGLE = -Math.PI / 2;              // mũi tên = 12h = -π/2

/* ── 2. TRẠNG THÁI GAME ─────────────────────────────────── */
let remainingSpins   = 1;
let totalPrize       = 0;
let totalSpinCount   = 0;
let playerName       = '';
let isSpinning       = false;
let doubleMultiplier = 1;
let wheelAngle       = 0;   // góc xoay hiện tại (radian, tích lũy)

/* ── 3. DOM ─────────────────────────────────────────────── */
const canvas       = document.getElementById('wheel-canvas');
const ctx          = canvas.getContext('2d');
const spinBtn      = document.getElementById('spin-btn');
const spinBtnText  = document.getElementById('spin-btn-text');
const spinsLeftEl  = document.getElementById('spins-left');
const totalPrizeEl = document.getElementById('total-prize');
const totalSpinsEl = document.getElementById('total-spins');
const resultDisp   = document.getElementById('result-display');
const historyList  = document.getElementById('history-list');
const noticeEl     = document.getElementById('special-notice');
const confettiCont = document.getElementById('confetti-container');
const wheelOuter   = document.querySelector('.wheel-outer-ring');

/* ── 4. WEIGHTED RANDOM ─────────────────────────────────── */
function weightedRandom() {
    const r = Math.random() * TOTAL_WEIGHT;
    let cum = 0;
    for (const seg of SEGMENTS) {
        cum += seg.weight;
        if (r < cum) return seg;
    }
    return SEGMENTS[0];
}

/* ── 5. VẼ VÒNG QUAY ─────────────────────────────────────
 *  Vẽ toàn bộ wheel tại góc `angle` (radian).
 *  Canvas không dùng CSS transform – mọi rotation qua angle.
 * ────────────────────────────────────────────────────────── */
function drawWheel(angle) {
    const w = canvas.width, h = canvas.height;
    const cx = w / 2, cy = h / 2;
    const r  = Math.min(cx, cy) - 6;

    ctx.clearRect(0, 0, w, h);

    for (let i = 0; i < NUM_SEG; i++) {
        const seg   = SEGMENTS[i];
        const start = angle + i * SLICE;
        const end   = start + SLICE;
        const mid   = start + SLICE / 2;

        /* Nền slice */
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, start, end);
        ctx.closePath();
        const g = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
        g.addColorStop(0, seg.color);
        g.addColorStop(1, seg.altColor);
        ctx.fillStyle = g;
        ctx.fill();

        /* Viền */
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth   = 2;
        ctx.stroke();

        /* Icon */
        const iR = r * 0.78;
        ctx.save();
        ctx.translate(cx + iR * Math.cos(mid), cy + iR * Math.sin(mid));
        ctx.rotate(mid + Math.PI / 2);
        ctx.font         = `${Math.floor(r * 0.085)}px serif`;
        ctx.textAlign    = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(seg.icon, 0, -r * 0.14);
        ctx.restore();

        /* Label */
        const tR = r * 0.56;
        ctx.save();
        ctx.translate(cx + tR * Math.cos(mid), cy + tR * Math.sin(mid));
        ctx.rotate(mid + Math.PI / 2);
        ctx.shadowColor   = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur    = 4;
        ctx.shadowOffsetX = 1;
        ctx.shadowOffsetY = 1;
        const fs = seg.label.length > 7 ? Math.floor(r * 0.068) : Math.floor(r * 0.08);
        ctx.font         = `900 ${fs}px 'Be Vietnam Pro', sans-serif`;
        ctx.fillStyle    = seg.textColor;
        ctx.textAlign    = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(seg.label, 0, 0);
        ctx.restore();
    }

    /* Viền ngoài dashed vàng */
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, 2 * Math.PI);
    ctx.strokeStyle = 'rgba(255,215,0,0.5)';
    ctx.lineWidth   = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    /* Nút tâm */
    const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.1);
    cg.addColorStop(0, '#FFF176');
    cg.addColorStop(1, '#FFD700');
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.1, 0, 2 * Math.PI);
    ctx.fillStyle   = cg;
    ctx.shadowColor = 'rgba(255,215,0,0.9)';
    ctx.shadowBlur  = 12;
    ctx.fill();
    ctx.shadowBlur  = 0;
}

/* ── 6. TÍNH GÓC ĐÍCH ────────────────────────────────────
 *  Công thức:
 *    target = POINTER_ANGLE - targetIndex * SLICE - SLICE/2
 *
 *  Sau đó chuẩn hóa để target > wheelAngle (không quay ngược)
 *  rồi cộng thêm 5-7 vòng đầy.
 * ────────────────────────────────────────────────────────── */
function calcFinalAngle(targetIndex) {
    // Góc cần thiết để TRUNG TÂM segment[targetIndex] trùng mũi tên
    const rawTarget = POINTER_ANGLE - targetIndex * SLICE - SLICE / 2;

    // Hiệu số từ wheelAngle đến rawTarget (luôn dương, trong [0, 2π))
    const diff = ((rawTarget - wheelAngle) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);

    // Thêm 5-7 vòng đầy để trông mượt
    const extraRounds = (5 + Math.floor(Math.random() * 3)) * 2 * Math.PI;

    return wheelAngle + diff + extraRounds;
}

/* ── 7. ANIMATION – requestAnimationFrame ───────────────
 *  Ease-out cubic: vòng quay chậm dần tự nhiên.
 *  Mỗi frame gọi drawWheel(angle) → mũi tên luôn chính xác.
 * ────────────────────────────────────────────────────────── */
function animateSpin(targetIndex, onComplete) {
    const startAngle = wheelAngle;
    const endAngle   = calcFinalAngle(targetIndex);
    const duration   = 4500; // ms
    let startTime    = null;

    function easeOutCubic(t) {
        return 1 - Math.pow(1 - t, 3);
    }

    function frame(timestamp) {
        if (!startTime) startTime = timestamp;
        const elapsed  = timestamp - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased    = easeOutCubic(progress);

        wheelAngle = startAngle + (endAngle - startAngle) * eased;
        drawWheel(wheelAngle);

        if (progress < 1) {
            requestAnimationFrame(frame);
        } else {
            wheelAngle = endAngle;
            drawWheel(wheelAngle);
            onComplete();
        }
    }

    requestAnimationFrame(frame);
}

/* ── 8. UI HELPERS ──────────────────────────────────────── */
function formatMoney(n) {
    return n === 0 ? '0đ' : n.toLocaleString('vi-VN') + 'đ';
}

function updateUI() {
    spinsLeftEl.textContent  = remainingSpins;
    totalPrizeEl.textContent = formatMoney(totalPrize);
    totalSpinsEl.textContent = totalSpinCount;

    const canSpin = remainingSpins > 0 && !isSpinning;
    spinBtn.disabled = !canSpin;
    spinBtnText.textContent = isSpinning
        ? 'ĐANG QUAY...'
        : remainingSpins === 0
            ? 'HẾT LƯỢT QUAY'
            : 'QUAY NGAY!';
}

function showResult(html, type = 'money') {
    resultDisp.innerHTML = `<div class="result-text ${type}">${html}</div>`;
}

function showNotice(html, type = '') {
    noticeEl.className = `special-notice ${type}`;
    noticeEl.innerHTML = html;
    noticeEl.classList.remove('hidden');
}

function hideNotice() { noticeEl.classList.add('hidden'); }

/* ── 9. LỊCH SỬ ─────────────────────────────────────────── */
function addHistory(label, icon, cssClass) {
    const empty = historyList.querySelector('.history-empty');
    if (empty) empty.remove();
    totalSpinCount++;

    const time = new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
    const li = document.createElement('li');
    li.className = `history-item ${cssClass}`;
    li.innerHTML = `
    <span class="history-num">#${totalSpinCount}</span>
    <span class="history-label">${icon} ${label}</span>
    <span class="history-time">${time}</span>
  `;
    historyList.prepend(li);
    updateUI();
}

/* ── 10. HIỆU ỨNG ─────────────────────────────────────── */
function triggerConfetti() {
    const colors = ['#FFD700','#FF4500','#FF6B35','#FFF176','#FF8C00','#C0392B','#2ecc71'];
    for (let i = 0; i < 90; i++) {
        const p = document.createElement('div');
        p.className = 'confetti-piece';
        p.style.cssText = `
      left:${Math.random() * 100}%;
      background:${colors[i % colors.length]};
      width:${6 + Math.random() * 8}px;
      height:${8 + Math.random() * 14}px;
      border-radius:${Math.random() > 0.5 ? '50%' : '2px'};
      animation-duration:${1.8 + Math.random() * 2}s;
      animation-delay:${Math.random() * 0.6}s;
    `;
        confettiCont.appendChild(p);
        p.addEventListener('animationend', () => p.remove());
    }
}

function triggerGoldGlow() {
    wheelOuter.classList.add('wheel-glow-gold');
    setTimeout(() => wheelOuter.classList.remove('wheel-glow-gold'), 900);
}

function triggerGreenGlow() {
    wheelOuter.classList.add('wheel-glow-green');
    setTimeout(() => wheelOuter.classList.remove('wheel-glow-green'), 900);
}

function triggerShake() {
    const ws = document.querySelector('.wheel-section');
    ws.classList.add('shaking');
    ws.addEventListener('animationend', () => ws.classList.remove('shaking'), { once: true });
}

/* ── 11. XỬ LÝ KẾT QUẢ ─────────────────────────────────── */
function processResult(segment, multiplier) {
    isSpinning = false;

    switch (segment.type) {

        case 'money': {
            const earned = segment.value * multiplier;
            totalPrize += earned;
            doubleMultiplier = 1;

            const mulLabel = multiplier > 1 ? ` × ${multiplier}` : '';
            const msg = multiplier > 1
                ? `🎊 Nhân đôi! <b>${formatMoney(earned)}</b>${mulLabel}`
                : `🎊 Bạn đã trúng: <b>${formatMoney(earned)}</b>`;

            showResult(msg, 'money');
            showNotice(`💰 Chúc mừng! Bạn nhận được <b>${formatMoney(earned)}</b> 🎉`, 'prize');
            addHistory(`+${formatMoney(earned)}${mulLabel}`, '💰', 'h-money');
            if (earned >= 100000) setTimeout(triggerConfetti, 200);
            updateUI();
            break;
        }

        case 'double': {
            doubleMultiplier *= 2;
            showResult(`✨ DOUBLE x${doubleMultiplier}! Đang quay thêm...`, 'double');
            showNotice(`🎊 DOUBLE! Nhân đôi phần thưởng (x${doubleMultiplier}) – Tự động quay!`, 'double');
            addHistory(`DOUBLE (x${doubleMultiplier})`, '✨', 'h-double');
            triggerGoldGlow();
            setTimeout(() => spinWheel(true), 1800);
            return; // không updateUI ngay
        }

        case 'extra_spin': {
            remainingSpins++;
            doubleMultiplier = 1;
            showResult('🎡 +1 Lượt quay!', 'extra');
            showNotice('🎁 Tuyệt vời! Bạn được thêm 1 lượt quay miễn phí!', 'extra-spin');
            addHistory('+1 Lượt quay', '🎡', 'h-extra');
            triggerGreenGlow();
            updateUI();
            break;
        }

        case 'lose_turn': {
            doubleMultiplier = 1;
            showResult('💨 Mất lượt!', 'lose');
            showNotice('😢 Rất tiếc! Bạn mất lượt lần này.', 'lose-turn');
            addHistory('Mất lượt', '💨', 'h-lose');
            triggerShake();
            updateUI();
            break;
        }
    }
}

/* ── 12. HÀM QUAY CHÍNH ─────────────────────────────────── */
function spinWheel(isAutoSpin = false) {
    if (isSpinning) return;
    if (!isAutoSpin && remainingSpins <= 0) return;

    isSpinning = true;
    hideNotice();
    if (!isAutoSpin) remainingSpins--;
    updateUI();

    // Ghi nhớ multiplier TRƯỚC khi chọn segment
    // (tránh race condition khi DOUBLE gọi lại)
    const currentMul = doubleMultiplier;
    const resultSeg  = weightedRandom();
    const targetIdx  = SEGMENTS.indexOf(resultSeg);

    animateSpin(targetIdx, () => {
        processResult(resultSeg, currentMul);
    });
}

/* ── 13. BẮT ĐẦU GAME ──────────────────────────────────── */
function startGame() {
    playerName = document.getElementById('player-name').value.trim() || 'Bạn';
    document.getElementById('player-name-display').textContent = playerName;
    document.getElementById('name-screen').classList.remove('active');
    document.getElementById('game-screen').classList.add('active');
    drawWheel(wheelAngle);
    updateUI();
}

/* ── 14. RESET GAME ─────────────────────────────────────── */
function resetGame() {
    remainingSpins   = 1;
    totalPrize       = 0;
    totalSpinCount   = 0;
    wheelAngle       = 0;
    isSpinning       = false;
    doubleMultiplier = 1;

    resultDisp.innerHTML  = `<span class="result-placeholder">Hãy quay để nhận lộc! 🍀</span>`;
    historyList.innerHTML = `<li class="history-empty">Chưa có lần quay nào...</li>`;
    hideNotice();
    drawWheel(0);
    updateUI();

    document.getElementById('game-screen').classList.remove('active');
    document.getElementById('name-screen').classList.add('active');
    document.getElementById('player-name').value = '';
}

/* ── 15. KHỞI TẠO ───────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('player-name').addEventListener('keydown', e => {
        if (e.key === 'Enter') startGame();
    });
    drawWheel(0);
});