const heart = document.querySelector('.border i');
const box = document.querySelector('.border');

heart.addEventListener('click', () => {
    const liked = heart.classList.toggle('liked');

    heart.classList.toggle('fa-regular');
    heart.classList.toggle('fa-solid');

    // reset + pop
    heart.classList.remove('pop');
    void heart.offsetWidth;
    heart.classList.add('pop');

    if (liked) bigConfetti();
});

function bigConfetti() {
    const colors = [
        '#ff1744',
        '#ff9100',
        '#ffea00',
        '#00e676',
        '#2979ff',
        '#d500f9'
    ];

    for (let i = 0; i < 20; i++) {
        const c = document.createElement('span');
        c.className = 'confetti';

        c.style.background =
            colors[Math.floor(Math.random() * colors.length)];

        /* BIG spread */
        c.style.setProperty('--x', `${(Math.random() - 0.5) * 220}px`);
        c.style.setProperty('--y', `${(Math.random() - 0.5) * 220}px`);

        box.appendChild(c);

        setTimeout(() => c.remove(), 900);
    }
}

// Camera + gallery behavior
const cameraBtn = document.querySelector('.fa-camera');
const modal = document.getElementById('cameraModal');
const videoEl = document.getElementById('cameraVideo');
const filePicker = document.getElementById('filePicker');
const thumbsList = document.getElementById('thumbsList');
const selectedStrip = document.getElementById('selectedStrip');
const captureBtn = document.getElementById('captureBtn');
const galleryBtn = document.getElementById('galleryBtn');
const switchBtn = document.getElementById('switchBtn');
const modeButtons = document.querySelectorAll('.mode');
const cancelBtn = document.querySelector('.camera-cancel');
const recordTimer = document.getElementById('recordTimer');

let cameraStream = null;
let currentFacing = 'environment';
let mode = 'photo';
let mediaRecorder = null;
let recordedChunks = [];
let recordStart = 0;

// gallery model
let gallery = []; // {id, type, src, selectedOrder}

function uid() { return Math.random().toString(36).slice(2,9); }

if (cameraBtn) {
    cameraBtn.style.cursor = 'pointer';
    cameraBtn.addEventListener('click', openCamera);
}

// hide video and gallery UI until camera is opened
if (videoEl) videoEl.style.display = 'none';
const thumbsContainer = document.getElementById('thumbs');
if (thumbsContainer) thumbsContainer.style.display = 'none';
if (selectedStrip) selectedStrip.style.display = 'none';

if (cancelBtn) {
    cancelBtn.addEventListener('click', closeCamera);
    cancelBtn.addEventListener('touchend', (ev) => { ev.preventDefault(); closeCamera(); });
    cancelBtn.style.cursor = 'pointer';
}
modal?.addEventListener('click', (e) => { if (e.target === modal) closeCamera(); });

// Fallback: delegate clicks in case the button is obscured or listeners miss on some mobile browsers
document.addEventListener('click', (e) => {
    const btn = e.target.closest && e.target.closest('.camera-cancel');
    if (btn) closeCamera();
});
document.addEventListener('touchend', (e) => {
    const btn = e.target.closest && e.target.closest('.camera-cancel');
    if (btn) { e.preventDefault(); closeCamera(); }
});

galleryBtn?.addEventListener('click', () => filePicker.click());
galleryBtn?.addEventListener('touchend', (ev) => { ev.preventDefault(); filePicker.click(); });
filePicker?.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    for (const f of files) {
        const type = f.type.startsWith('video') ? 'video' : 'image';
        const src = await readFileAsDataURL(f);
        addToGallery({ id: uid(), type, src });
    }
    filePicker.value = '';
});

switchBtn?.addEventListener('click', async () => {
    currentFacing = currentFacing === 'environment' ? 'user' : 'environment';
    await startCamera();
});

modeButtons.forEach(b => b.addEventListener('click', () => {
    modeButtons.forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    mode = b.dataset.mode;
    captureBtn.textContent = mode === 'photo' ? '●' : (mediaRecorder && mediaRecorder.state === 'recording' ? '■' : '●');
}));

if (captureBtn) {
    captureBtn.addEventListener('click', async () => {
        if (mode === 'photo') capturePhoto();
        else { if (!mediaRecorder || mediaRecorder.state === 'inactive') startRecording(); else stopRecording(); }
    });
    captureBtn.addEventListener('touchend', (ev) => { ev.preventDefault(); if (mode === 'photo') capturePhoto(); else { if (!mediaRecorder || mediaRecorder.state === 'inactive') startRecording(); else stopRecording(); } });
}

function readFileAsDataURL(file){
    return new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result);
        r.onerror = rej;
        r.readAsDataURL(file);
    });
}

function addToGallery(item){
    gallery.push(item);
    renderThumbs();
}

function renderThumbs(){
    thumbsList.innerHTML = '';
    for (const g of gallery) {
        const div = document.createElement('div');
        div.className = 'thumb';
        div.dataset.id = g.id;
        if (g.type === 'image') div.innerHTML = `<img src="${g.src}" alt="">`;
        else div.innerHTML = `<video src="${g.src}" muted></video>`;

        const overlay = document.createElement('div'); overlay.className='thumb-overlay';
        const badge = document.createElement('div'); badge.className='order-badge'; badge.textContent = g.selectedOrder||'';
        overlay.appendChild(badge);
        div.appendChild(overlay);

        div.addEventListener('click', () => toggleSelect(g.id));
        thumbsList.appendChild(div);
    }
    renderSelectedStrip();
}

function renderSelectedStrip(){
    selectedStrip.innerHTML = '';
    const selected = gallery.filter(x=>x.selectedOrder).sort((a,b)=>a.selectedOrder-b.selectedOrder);
    for (const s of selected){
        const el = document.createElement('div'); el.className='selected-item';
        if (s.type==='image') el.innerHTML = `<img src="${s.src}">`;
        else el.innerHTML = `<video src="${s.src}" muted></video>`;
        const overlay = document.createElement('div'); overlay.className='sel-overlay';
        const num = document.createElement('div'); num.className='sel-number'; num.textContent = s.selectedOrder;
        overlay.appendChild(num);
        const send = document.createElement('button'); send.className='sel-send'; send.textContent='✈';
        send.addEventListener('click', ()=>chooseContactAndSend(s));
        el.appendChild(overlay); el.appendChild(send);
        selectedStrip.appendChild(el);
    }
}

function toggleSelect(id){
    const item = gallery.find(x=>x.id===id); if(!item) return;
    if (!item.selectedOrder){
        // assign next order
        const max = gallery.reduce((m,c)=>Math.max(m, c.selectedOrder||0), 0);
        item.selectedOrder = max + 1;
    } else {
        const removedOrder = item.selectedOrder; item.selectedOrder = undefined;
        // renumber others
        gallery.forEach(g=>{ if (g.selectedOrder && g.selectedOrder>removedOrder) g.selectedOrder -=1; });
    }
    renderThumbs();
}

function chooseContactAndSend(item){
    const contact = prompt('Select contact name to send to:');
    if (contact) alert(`Sending ${item.type} to ${contact}`);
}

async function openCamera(){
    modal.classList.remove('hidden');
    // show video and gallery UI
    if (videoEl) videoEl.style.display = 'block';
    if (thumbsContainer) thumbsContainer.style.display = 'block';
    if (selectedStrip) selectedStrip.style.display = 'flex';
    // re-render gallery/thumbs in case items were previously selected
    try { renderThumbs(); } catch (e) {}
    await startCamera();
}

async function startCamera(){
    if (cameraStream){ cameraStream.getTracks().forEach(t=>t.stop()); cameraStream=null; }
    try{
        cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: currentFacing }, audio: mode==='video' });
        if (videoEl) { videoEl.srcObject = cameraStream; await videoEl.play().catch(()=>{}); }
    }catch(e){ console.warn('camera start failed', e); const fb = modal.querySelector('.camera-fallback'); if(fb) fb.style.display='block'; }
}

function closeCamera(){
    // stop and clear video stream
    if (videoEl){
        try { videoEl.pause(); } catch(e){}
        try { videoEl.srcObject = null; } catch(e){}
    }
    if (cameraStream){ cameraStream.getTracks().forEach(t=>t.stop()); cameraStream=null; }

    // stop any recording
    stopRecording(true);

    // hide modal
    if (modal) modal.classList.add('hidden');

    // hide video and gallery UI
    if (videoEl) videoEl.style.display = 'none';
    if (thumbsContainer) thumbsContainer.style.display = 'none';
    if (selectedStrip) selectedStrip.style.display = 'none';

        // do NOT clear gallery or selections — preserve between opens
        recordedChunks = [];
        mediaRecorder = null;

    // reset controls
    if (captureBtn) captureBtn.textContent = '●';
    stopTimer();
}

function capturePhoto(){
    if (!videoEl) return;
    const c = document.createElement('canvas'); c.width = videoEl.videoWidth; c.height = videoEl.videoHeight;
    const ctx = c.getContext('2d'); ctx.drawImage(videoEl, 0, 0, c.width, c.height);
    const data = c.toDataURL('image/jpeg'); addToGallery({ id: uid(), type: 'image', src: data });
}

function startRecording(){
    if (!cameraStream) return;
    recordedChunks = [];
    mediaRecorder = new MediaRecorder(cameraStream, { mimeType: 'video/webm;codecs=vp9' });
    mediaRecorder.ondataavailable = (e)=> { if (e.data && e.data.size) recordedChunks.push(e.data); };
    mediaRecorder.onstop = ()=>{
        const blob = new Blob(recordedChunks, { type: 'video/webm' });
        const src = URL.createObjectURL(blob);
        addToGallery({ id: uid(), type: 'video', src });
        stopTimer();
    };
    mediaRecorder.start();
    startTimer();
    captureBtn.textContent='■';
}

function stopRecording(force){
    if (mediaRecorder && mediaRecorder.state === 'recording') mediaRecorder.stop();
    mediaRecorder = null;
    captureBtn.textContent='●';
    if (force) stopTimer();
}

function startTimer(){ recordStart = Date.now(); recordTimer.classList.remove('hidden'); updateTimer(); }
function stopTimer(){ recordTimer.classList.add('hidden'); recordTimer.textContent='00:00'; clearTimeout(recordTimer._t); }
function updateTimer(){ const s = Math.floor((Date.now()-recordStart)/1000); const mm = String(Math.floor(s/60)).padStart(2,'0'); const ss = String(s%60).padStart(2,'0'); recordTimer.textContent = `${mm}:${ss}`; recordTimer._t = setTimeout(updateTimer, 250); }


const openBtn = document.getElementById('openCam');
const closeBtn = document.getElementById('closeCam');
const overlay = document.getElementById('cameraOverlay');
const video = document.getElementById('camera');

let stream = null;

openBtn.addEventListener('click', async () => {
    overlay.style.display = 'block';

    try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
        video.srcObject = stream;
    } catch (err) {
        alert('Camera access denied');
        overlay.style.display = 'none';
    }
});

closeBtn.addEventListener('click', () => {
    overlay.style.display = 'none';

    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
    }
});
