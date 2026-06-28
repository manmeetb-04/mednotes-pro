const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;
const OWNER_PASSWORD = 'shivam@admin2024';

const uploadsDir = path.join(__dirname, 'public/uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

app.use(express.json());
app.use(express.static('public'));
app.use('/uploads', express.static('public/uploads'));

const subjects = {
  '1st': [
    { id: 'anatomy', name: 'Anatomy', icon: '🦴', color: '#e74c3c' },
    { id: 'physiology', name: 'Physiology', icon: '💓', color: '#3498db' },
    { id: 'biochemistry', name: 'Biochemistry', icon: '🧬', color: '#2ecc71' },
    { id: 'homoeopathic-pharmacy', name: 'Homoeopathic Pharmacy', icon: '💊', color: '#e67e22' },
    { id: 'organon-philosophy-psychology', name: 'Organon of Medicine, Principles of Homoeopathic Philosophy & Psychology', icon: '📖', color: '#9b59b6' },
  ],
  '2nd': [
    { id: 'pathology', name: 'Pathology (incl. Microbiology & Parasitology)', icon: '🔬', color: '#9b59b6' },
    { id: 'fmt', name: 'Forensic Medicine & Toxicology', icon: '⚖️', color: '#e74c3c' },
    { id: 'materia-medica', name: 'Homoeopathic Materia Medica', icon: '🌿', color: '#27ae60' },
    { id: 'organon-philosophy', name: 'Organon of Medicine & Homoeopathic Philosophy', icon: '📖', color: '#8e44ad' },
    { id: 'obs-gynae', name: 'Obstetrics & Gynaecology', icon: '🤱', color: '#e91e63' },
    { id: 'surgery', name: 'Surgery', icon: '🏥', color: '#3498db' },
    { id: 'repertory', name: 'Repertory', icon: '📚', color: '#f39c12' },
    { id: 'practice-of-medicine', name: 'Practice of Medicine', icon: '🩺', color: '#1abc9c' },
  ]
};

const dbPath = path.join(__dirname, 'notes-db.json');

function loadDB() {
  if (fs.existsSync(dbPath)) return JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
  return { notes: [] };
}

function saveDB(db) {
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'public/uploads/'),
  filename: (req, file, cb) => {
    const sanitized = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    cb(null, Date.now() + '-' + sanitized);
  }
});
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(new Error('Only PDF files allowed'));
  },
  limits: { fileSize: 50 * 1024 * 1024 }
});

app.get('/api/subjects', (req, res) => res.json(subjects));

app.get('/api/notes', (req, res) => {
  const { semester, subject } = req.query;
  const db = loadDB();
  let notes = db.notes;
  if (semester) notes = notes.filter(n => n.semester === semester);
  if (subject) notes = notes.filter(n => n.subject === subject);
  notes.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  res.json(notes);
});

app.post('/api/auth', (req, res) => {
  res.json({ success: req.body.password === OWNER_PASSWORD });
});

app.post('/api/upload', upload.single('pdf'), (req, res) => {
  if (req.body.password !== OWNER_PASSWORD) {
    if (req.file) fs.unlinkSync(req.file.path);
    return res.status(403).json({ error: 'Unauthorized' });
  }
  const db = loadDB();
  const note = {
    id: Date.now().toString(),
    title: req.body.title,
    semester: req.body.semester,
    subject: req.body.subject,
    filename: req.file.filename,
    originalName: req.file.originalname,
    size: req.file.size,
    uploadedAt: new Date().toISOString()
  };
  db.notes.push(note);
  saveDB(db);
  res.json({ success: true, note });
});

app.delete('/api/notes/:id', (req, res) => {
  if (req.body.password !== OWNER_PASSWORD) return res.status(403).json({ error: 'Unauthorized' });
  const db = loadDB();
  const note = db.notes.find(n => n.id === req.params.id);
  if (note) {
    const filePath = path.join(__dirname, 'public/uploads', note.filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    db.notes = db.notes.filter(n => n.id !== req.params.id);
    saveDB(db);
  }
  res.json({ success: true });
});

app.get('/api/stats', (req, res) => {
  const db = loadDB();
  res.json({
    totalNotes: db.notes.length,
    totalSize: db.notes.reduce((sum, n) => sum + n.size, 0),
    subjects: [...new Set(db.notes.map(n => n.subject))].length
  });
});

app.listen(PORT, () => console.log(`MedNotes running at http://localhost:${PORT}`));
