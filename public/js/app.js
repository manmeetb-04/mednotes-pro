// ========== CUSTOM CURSOR ==========
const cursorDot = document.getElementById('cursorDot');
const cursorRing = document.getElementById('cursorRing');
let mouseX = 0, mouseY = 0, ringX = 0, ringY = 0;

document.addEventListener('mousemove', e => {
  mouseX = e.clientX;
  mouseY = e.clientY;
  cursorDot.style.left = mouseX - 4 + 'px';
  cursorDot.style.top = mouseY - 4 + 'px';
});

function animateRing() {
  ringX += (mouseX - ringX) * 0.15;
  ringY += (mouseY - ringY) * 0.15;
  cursorRing.style.left = ringX - 20 + 'px';
  cursorRing.style.top = ringY - 20 + 'px';
  requestAnimationFrame(animateRing);
}
animateRing();

function bindCursorHover() {
  document.querySelectorAll('a, button, .subject-card, .note-item, input, select, .file-upload-area, .card-btn').forEach(el => {
    el.addEventListener('mouseenter', () => cursorRing.classList.add('hovering'));
    el.addEventListener('mouseleave', () => cursorRing.classList.remove('hovering'));
  });
}
bindCursorHover();

// ========== INTERACTIVE 3D ILLUSTRATIONS ==========
function setup3DTracking(stageId, objId, maxRotate = 20, maxShift = 15) {
  const stage = document.getElementById(stageId);
  const obj = document.getElementById(objId);
  if (!stage || !obj) return;

  let targetRX = 0, targetRY = 0, currentRX = 0, currentRY = 0;
  let targetSX = 0, targetSY = 0, currentSX = 0, currentSY = 0;

  document.addEventListener('mousemove', e => {
    const rect = stage.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const dx = (e.clientX - centerX) / (rect.width / 2);
    const dy = (e.clientY - centerY) / (rect.height / 2);
    const dist = Math.sqrt(dx * dx + dy * dy);
    const falloff = Math.max(0, 1 - dist * 0.3);

    targetRY = dx * maxRotate * falloff;
    targetRX = -dy * maxRotate * 0.6 * falloff;
    targetSX = dx * maxShift * falloff;
    targetSY = dy * maxShift * 0.5 * falloff;
  });

  function animate() {
    currentRX += (targetRX - currentRX) * 0.08;
    currentRY += (targetRY - currentRY) * 0.08;
    currentSX += (targetSX - currentSX) * 0.08;
    currentSY += (targetSY - currentSY) * 0.08;
    obj.style.transform =
      `perspective(1000px) rotateX(${currentRX}deg) rotateY(${currentRY}deg) translate(${currentSX}px, ${currentSY}px)`;
    requestAnimationFrame(animate);
  }
  animate();
}

setup3DTracking('microscopeStage', 'microscope3d', 25, 20);
setup3DTracking('stethoscopeStage', 'stethoscope3d', 18, 12);

// ========== SCROLL REVEAL ==========
const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) entry.target.classList.add('visible');
  });
}, { threshold: 0.1 });

document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

// ========== NAVBAR SCROLL ==========
window.addEventListener('scroll', () => {
  const navbar = document.querySelector('.navbar');
  if (window.scrollY > 100) {
    navbar.style.background = 'rgba(10, 10, 15, 0.95)';
    navbar.style.boxShadow = '0 4px 30px rgba(0,0,0,0.3)';
  } else {
    navbar.style.background = 'rgba(10, 10, 15, 0.8)';
    navbar.style.boxShadow = 'none';
  }
});

// ========== APP STATE ==========
let currentSemester = '1st';
let adminPassword = '';
let subjectsData = {};

async function init() {
  const res = await fetch('/api/subjects');
  subjectsData = await res.json();
  renderSubjects();
  loadStats();
}

function renderSubjects() {
  const grid = document.getElementById('subjectsGrid');
  const subjects = subjectsData[currentSemester] || [];
  grid.innerHTML = '';

  subjects.forEach((sub, i) => {
    const card = document.createElement('div');
    card.className = 'subject-card reveal';
    card.style.setProperty('--card-accent', `linear-gradient(135deg, ${sub.color}, ${sub.color}88)`);
    card.style.animationDelay = `${i * 0.1}s`;
    card.innerHTML = `
      <div class="card-glow" style="background:${sub.color}"></div>
      <div class="card-icon" style="background:${sub.color}15">${sub.icon}</div>
      <div class="card-title">${sub.name}</div>
      <div class="card-count" id="count-${sub.id}">Loading...</div>
      <button class="card-btn" onclick="openSubjectNotes('${sub.id}', \`${sub.name}\`, '${sub.icon}')">
        📄 View Notes →
      </button>
    `;
    grid.appendChild(card);
    observer.observe(card);
    loadNoteCount(sub.id);
  });

  bindCursorHover();
}

async function loadNoteCount(subjectId) {
  const res = await fetch(`/api/notes?semester=${currentSemester}&subject=${subjectId}`);
  const notes = await res.json();
  const el = document.getElementById(`count-${subjectId}`);
  if (el) el.textContent = `${notes.length} note${notes.length !== 1 ? 's' : ''} available`;
}

async function loadStats() {
  const res = await fetch('/api/stats');
  const stats = await res.json();
  animateCounter('stat-notes', stats.totalNotes);
}

function animateCounter(id, target) {
  const el = document.getElementById(id);
  let current = 0;
  const step = Math.max(1, Math.floor(target / 30));
  const timer = setInterval(() => {
    current += step;
    if (current >= target) { current = target; clearInterval(timer); }
    el.textContent = current;
  }, 40);
}

function switchSemester(sem) {
  currentSemester = sem;
  document.querySelectorAll('.sem-tab').forEach(t => t.classList.toggle('active', t.dataset.sem === sem));
  renderSubjects();
  populateSubjectSelect();
}

// ========== NOTES PANEL ==========
async function openSubjectNotes(subjectId, name, icon) {
  document.getElementById('panelTitle').textContent = `${icon} ${name}`;
  document.getElementById('notesPanel').classList.add('open');
  document.getElementById('panelOverlay').classList.add('open');

  const body = document.getElementById('panelBody');
  body.innerHTML = '<div class="empty-state"><div class="empty-icon">⏳</div><p>Loading notes...</p></div>';

  const res = await fetch(`/api/notes?semester=${currentSemester}&subject=${subjectId}`);
  const notes = await res.json();

  if (notes.length === 0) {
    body.innerHTML = '<div class="empty-state"><div class="empty-icon">📭</div><p>No notes uploaded yet for this subject.</p></div>';
    return;
  }

  body.innerHTML = notes.map(n => `
    <div class="note-item">
      <div class="note-info">
        <div class="note-title">📄 ${escapeHtml(n.title)}</div>
        <div class="note-meta">
          <span>📦 ${formatSize(n.size)}</span>
          <span>📅 ${new Date(n.uploadedAt).toLocaleDateString()}</span>
        </div>
        <a href="/uploads/${encodeURIComponent(n.filename)}" download="${escapeHtml(n.originalName)}" class="note-download">
          ⬇ Download PDF
        </a>
      </div>
    </div>
  `).join('');
}

function closePanel() {
  document.getElementById('notesPanel').classList.remove('open');
  document.getElementById('panelOverlay').classList.remove('open');
}

// ========== ADMIN ==========
async function adminLogin() {
  const pw = document.getElementById('adminPassword').value;
  const res = await fetch('/api/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: pw })
  });
  const data = await res.json();
  if (data.success) {
    adminPassword = pw;
    document.getElementById('adminLogin').style.display = 'none';
    document.getElementById('uploadForm').classList.add('visible');
    populateSubjectSelect();
    loadAdminNotes();
    showToast('Welcome back, Owner!');
  } else {
    showToast('Wrong password!', true);
  }
}

function populateSubjectSelect() {
  const sel = document.getElementById('uploadSubject');
  const sem = document.getElementById('uploadSem').value;
  const subjects = subjectsData[sem] || [];
  sel.innerHTML = subjects.map(s => `<option value="${s.id}">${s.icon} ${s.name}</option>`).join('');
}

document.getElementById('uploadSem').addEventListener('change', populateSubjectSelect);

const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');

['dragenter', 'dragover'].forEach(e => dropZone.addEventListener(e, ev => { ev.preventDefault(); dropZone.classList.add('dragover'); }));
['dragleave', 'drop'].forEach(e => dropZone.addEventListener(e, ev => { ev.preventDefault(); dropZone.classList.remove('dragover'); }));

dropZone.addEventListener('drop', e => {
  const file = e.dataTransfer.files[0];
  if (file && file.type === 'application/pdf') {
    fileInput.files = e.dataTransfer.files;
    document.getElementById('fileName').textContent = `✅ ${file.name}`;
  }
});

fileInput.addEventListener('change', () => {
  if (fileInput.files[0]) {
    document.getElementById('fileName').textContent = `✅ ${fileInput.files[0].name}`;
  }
});

async function uploadNote() {
  const title = document.getElementById('uploadTitle').value.trim();
  const file = fileInput.files[0];
  if (!title) return showToast('Please enter a title', true);
  if (!file) return showToast('Please select a PDF', true);

  const btn = document.getElementById('uploadBtn');
  btn.disabled = true;
  btn.textContent = '⏳ Uploading...';

  const formData = new FormData();
  formData.append('pdf', file);
  formData.append('title', title);
  formData.append('semester', document.getElementById('uploadSem').value);
  formData.append('subject', document.getElementById('uploadSubject').value);
  formData.append('password', adminPassword);

  try {
    const res = await fetch('/api/upload', { method: 'POST', body: formData });
    const data = await res.json();
    if (data.success) {
      showToast('Note uploaded successfully!');
      document.getElementById('uploadTitle').value = '';
      fileInput.value = '';
      document.getElementById('fileName').textContent = '';
      loadAdminNotes();
      renderSubjects();
      loadStats();
    } else {
      showToast(data.error || 'Upload failed', true);
    }
  } catch {
    showToast('Upload failed', true);
  }
  btn.disabled = false;
  btn.textContent = '🚀 Upload Note';
}

async function loadAdminNotes() {
  const res = await fetch('/api/notes');
  const notes = await res.json();
  const list = document.getElementById('adminNotesList');
  if (notes.length === 0) {
    list.innerHTML = '<p style="color:var(--text-secondary);text-align:center;padding:1rem;">No notes uploaded yet</p>';
    return;
  }
  list.innerHTML = '<h4 style="margin:1.5rem 0 1rem;font-family:Space Grotesk,sans-serif;">📋 All Uploaded Notes</h4>' +
    notes.map(n => `
      <div class="admin-note-item">
        <div>
          <div style="font-weight:600;font-size:0.9rem;">${escapeHtml(n.title)}</div>
          <div style="color:var(--text-secondary);font-size:0.75rem;">${n.semester} Year — ${n.subject} — ${formatSize(n.size)}</div>
        </div>
        <button class="delete-btn" onclick="deleteNote('${n.id}')">🗑 Delete</button>
      </div>
    `).join('');
}

async function deleteNote(id) {
  if (!confirm('Delete this note?')) return;
  await fetch(`/api/notes/${id}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: adminPassword })
  });
  showToast('Note deleted');
  loadAdminNotes();
  renderSubjects();
  loadStats();
}

// ========== TILT ON CARDS ==========
document.addEventListener('mousemove', e => {
  document.querySelectorAll('.subject-card').forEach(card => {
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (x >= 0 && x <= rect.width && y >= 0 && y <= rect.height) {
      const rotateX = (y - rect.height / 2) / rect.height * -6;
      const rotateY = (x - rect.width / 2) / rect.width * 6;
      card.style.transform = `translateY(-8px) perspective(800px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
    }
  });
});

// ========== UTILITIES ==========
function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function showToast(msg, isError = false) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = 'toast show' + (isError ? ' error' : '');
  setTimeout(() => toast.className = 'toast', 3000);
}

init();
