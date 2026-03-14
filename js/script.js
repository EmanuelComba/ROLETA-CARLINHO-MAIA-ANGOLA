// --- SPA NAVIGATION LOGIC ---
function showView(viewId) {
    document.querySelectorAll('.ui-view').forEach(view => {
        view.classList.add('hidden');
    });
    const target = document.getElementById(viewId);
    if (target) {
        target.classList.remove('hidden');
        window.scrollTo(0, 0);
    }
}

// --- GLOBAL STATE ---
let balance = 0;
let spinsLeft = 3;
let currentSpin = 0;
let isSpinning = false;
let startAngle = 0;

// Elementos
const canvas = document.getElementById('wheelCanvas');
const ctx = canvas && canvas.getContext('2d');
const spinBtn = document.getElementById('spinBtn');
const balanceEl = document.getElementById('balance');
const spinsLeftEl = document.getElementById('spinsLeft');
const winPopup = document.getElementById('winPopup');
const winAmountEl = document.getElementById('winAmount');
const closePopupBtn = document.getElementById('closePopup');
const limitPopup = document.getElementById('limitPopup');
const limitWithdrawBtn = document.getElementById('limitWithdrawBtn');
const withdrawBtn = document.getElementById('withdrawBtn');

/* --- Motor de Som (Web Audio API) --- */
let audioCtx = null;
function getAudioCtx() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
}
/**
 * Som de clique/tique (usado quando o ponteiro bate em uma divisória)
 */
function playTick(volume = 0.35) {
    const ac = getAudioCtx();
    const buf = ac.createBuffer(1, ac.sampleRate * 0.04, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 6);
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(volume, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.04);
    src.playbackRate.value = 0.8 + Math.random() * 0.5;
    src.connect(gain);
    gain.connect(ac.destination);
    src.start();
}
/**
 * Som de "Whoosh" (usado no início do giro)
 */
function playWhoosh() {
    const ac = getAudioCtx();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(80, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(400, ac.currentTime + 0.25);
    gain.gain.setValueAtTime(0.18, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + 0.35);
}
/**
 * Som de Vitória (fanfarra tecnológica)
 */
function playWin() {
    const ac = getAudioCtx();
    const notes = [523, 659, 784, 1047]; // Notas Dó, Mi, Sol, Dó
    notes.forEach((freq, i) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        const t = ac.currentTime + i * 0.13;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.28, t + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.4);
    });
}

// --- RULETA DATA ---
const SEQUENCE = [
    { label: "6.500 Kz", image: "Nova pasta/6.500KZ-removebg-preview.webp", value: 6500 },
    { label: "Nada", image: "Nova pasta/nada-removebg-preview.webp", value: 0 },
    { label: "iPhone 17", image: "Nova pasta/iPHOHE_17-removebg-preview.webp", value: 0 },
    { label: "15.000 Kz", image: "Nova pasta/15.000KZ-removebg-preview.webp", value: 15000 },
    { label: "4.000 Kz", image: "Nova pasta/4.000KZ-removebg-preview.webp", value: 4000 },
    { label: "50.000 Kz", image: "Nova pasta/50.000kz.webp", value: 50000 },
    { label: "7.000 Kz", image: "Nova pasta/7.000KZ-removebg-preview.webp", value: 7000 },
    { label: "20.000 Kz", image: "Nova pasta/20.000KZ-removebg-preview.webp", value: 20000 },
    { label: "10.000 Kz", image: "Nova pasta/10.000KZ-removebg-preview.webp", value: 10000 },
    { label: "+7 Rodadas", image: "Nova pasta/7_RODADAS-removebg-preview.webp", value: "spins" }
];
const COLORS = ["#ffcc00", "#ed1c24", "#00a651", "#2e3192", "#ff7b00", "#ec008c", "#00aeef", "#8b5e3c", "#333333", "#ffffff"];
const arcSize = (2 * Math.PI) / 10;
const loadedImages = {};

// --- GAME LOGIC ---
function loadImages() {
    SEQUENCE.forEach((seg, index) => {
        const img = new Image();
        img.src = seg.image;
        img.onload = () => { loadedImages[index] = img; if (Object.keys(loadedImages).length === 10) drawWheel(); };
    });
}

function drawWheel() {
    if (!canvas) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const centerX = canvas.width / 2, centerY = canvas.height / 2, radius = canvas.width / 2 - 20;

    SEQUENCE.forEach((seg, i) => {
        const angle = startAngle + i * arcSize;
        ctx.save();
        ctx.beginPath();
        ctx.fillStyle = COLORS[i % COLORS.length];
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, radius, angle, angle + arcSize);
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.clip();
        if (loadedImages[i]) {
            const baseWidth = 2 * radius * Math.tan(arcSize / 2) * 1.4;
            const imgHeight = radius * 1.25;
            ctx.save();
            ctx.translate(centerX, centerY);
            ctx.rotate(angle + arcSize / 2);
            ctx.rotate(-Math.PI / 2);
            ctx.drawImage(loadedImages[i], -baseWidth / 2, -0.05 * radius, baseWidth, imgHeight);
            ctx.restore();
        }
        ctx.restore();

        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(angle + arcSize / 2);
        ctx.textAlign = "right";
        ctx.font = "900 40px Montserrat, sans-serif";
        ctx.shadowColor = "rgba(0, 0, 0, 1)";
        ctx.shadowBlur = 8;
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 6;
        ctx.strokeText(seg.label, radius - 15, 15);
        ctx.fillStyle = (i === 9) ? "#000" : "#fff";
        ctx.fillText(seg.label, radius - 15, 15);
        ctx.restore();
        ctx.restore();
    });

    // Ring Dots
    ctx.save();
    ctx.translate(centerX, centerY);
    for (let i = 0; i < 20; i++) {
        const dotAngle = (i * 2 * Math.PI) / 20;
        ctx.beginPath();
        ctx.arc(Math.cos(dotAngle) * radius, Math.sin(dotAngle) * radius, 5, 0, Math.PI * 2);
        ctx.fillStyle = "#ffcc00"; ctx.fill();
    }
    ctx.restore();
}

function spin() {
    if (isSpinning || spinsLeft <= 0) return;
    if (spinBtn) spinBtn.disabled = true;
    
    playWhoosh();
    isSpinning = true;
    spinsLeft--;
    updateStats();

    const winSequence = [4, 1, 9, 3, 1, 6, 8, 7, 5, 7];
    let winningIndex = winSequence[currentSpin] !== undefined ? winSequence[currentSpin] : (currentSpin % 10);
    if (winningIndex === 2) winningIndex = 3;

    const extraSpins = 8 + Math.floor(Math.random() * 2);
    const baseRotation = extraSpins * 2 * Math.PI;
    let targetAngle = baseRotation - (winningIndex * arcSize + arcSize / 2);
    while (targetAngle < startAngle + Math.PI * 4) targetAngle += 2 * Math.PI;

    const initialAngle = startAngle, finalAngle = targetAngle, startTime = performance.now(), duration = 5000;

    function animate(currentTime) {
        const elapsed = currentTime - startTime, progress = Math.min(elapsed / duration, 1);
        const ease = 1 - Math.pow(1 - progress, 4);
        const prevAngle = startAngle;
        startAngle = initialAngle + (finalAngle - initialAngle) * ease;
        if (Math.floor((startAngle + (arcSize / 2)) / arcSize) !== Math.floor((prevAngle + (arcSize / 2)) / arcSize)) { playTick(); }
        drawWheel();
        if (progress < 1) requestAnimationFrame(animate); else finishSpin(winningIndex);
    }
    requestAnimationFrame(animate);
}

function finishSpin(winningIndex) {
    isSpinning = false;
    const prize = SEQUENCE[winningIndex];
    currentSpin++;
    if (prize.value === "spins") spinsLeft += 7; else balance += prize.value;
    
    if (spinBtn && spinsLeft > 0) spinBtn.disabled = false;

    setTimeout(() => {
        if (prize.value !== 0) { playWin(); }
        winAmountEl.innerText = prize.label;
        winPopup.classList.remove('hidden');
        updateStats();
    }, 500);
}

function updateStats() {
    if (balanceEl) balanceEl.innerText = balance.toLocaleString() + " Kz";
    if (spinsLeftEl) spinsLeftEl.innerText = spinsLeft;
    if (spinsLeft === 0 && !isSpinning) {
        setTimeout(() => { limitPopup.classList.remove('hidden'); withdrawBtn.disabled = false; }, 1500);
    }
}

// --- EVENT LISTENERS LANDING & CADASTRO ---
document.getElementById('btn-landing-continuar')?.addEventListener('click', () => showView('view-cadastro'));

document.getElementById('regForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    showView('view-roleta');
    loadImages();
});

// --- EVENT LISTENERS ROLETA ---
spinBtn?.addEventListener('click', spin);
closePopupBtn?.addEventListener('click', () => winPopup.classList.add('hidden'));

const handleWithdraw = () => {
    const withdrawalValueEl = document.getElementById('withdrawalValue');
    if (withdrawalValueEl) {
        withdrawalValueEl.innerText = balance.toLocaleString() + " Kz";
    }
    // Fechar popups se estiverem abertos
    winPopup?.classList.add('hidden');
    limitPopup?.classList.add('hidden');

    showView('view-pagamento');
};

limitWithdrawBtn?.addEventListener('click', handleWithdraw);
withdrawBtn?.addEventListener('click', handleWithdraw);

// --- EVENT LISTENERS PAGAMENTO ---
const methodExpress = document.getElementById('methodExpress');
const methodIban = document.getElementById('methodIban');
const expressFields = document.getElementById('expressFields');
const ibanFields = document.getElementById('ibanFields');

methodExpress?.addEventListener('click', () => {
    methodExpress.classList.add('active');
    methodIban.classList.remove('active');
    expressFields.classList.remove('hidden');
    ibanFields.classList.add('hidden');
});

methodIban?.addEventListener('click', () => {
    methodIban.classList.add('active');
    methodExpress.classList.remove('active');
    ibanFields.classList.remove('hidden');
    expressFields.classList.add('hidden');
});

document.getElementById('paymentFormUnified')?.addEventListener('submit', (e) => {
    e.preventDefault();
    showView('view-verificando');
    setTimeout(() => {
        showView('view-video');
        // Injetar o Smartplayer do Vturb
        const videoHolder = document.getElementById('videoHolder');
        if (videoHolder) {
            videoHolder.innerHTML = '<vturb-smartplayer id="vid-69b5ad884601d16cb06b8486" style="display: block; margin: 0 auto; width: 100%; max-width: 400px;"></vturb-smartplayer>';
            const s = document.createElement("script");
            s.src = "https://scripts.converteai.net/feb3ec10-ce8a-430d-a427-922418666e51/players/69b5ad884601d16cb06b8486/v4/player.js";
            s.async = true;
            document.head.appendChild(s);
        }
    }, 3000);
});

// --- INITIALIZE ---
updateStats();
