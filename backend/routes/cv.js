const express = require('express');
const db = require('../db/database');
const authMiddleware = require('../middleware/auth');
const { validateCvInput } = require('../validation/cv');

const router = express.Router();

const SELECT_CV_BY_ID = 'SELECT * FROM cvs WHERE id = ?';

function parseJsonColumn(value) {
  return value ? JSON.parse(value) : null;
}

function toJsonColumn(value) {
  return value != null ? JSON.stringify(value) : null;
}

// Vienintelė vieta, kur DB eilutė paverčiama API atsakymu (anksčiau – 3 kopijos)
function toCv(row) {
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    experience: parseJsonColumn(row.experience),
    education: parseJsonColumn(row.education),
    skills: parseJsonColumn(row.skills),
    created_at: row.created_at,
  };
}

// CV laukai DB stulpelių tvarka: name, email, phone, experience, education, skills
function toCvColumns({ name, email, phone, experience, education, skills }) {
  return [
    name.trim(),
    email || null,
    phone || null,
    toJsonColumn(experience),
    toJsonColumn(education),
    toJsonColumn(skills),
  ];
}

// --- Bendri middleware (anksčiau tas pats kodas kartotas PUT ir DELETE handleriuose) ---

function requireValidCvId(req, res, next) {
  const cvId = parseInt(req.params.id, 10);
  if (isNaN(cvId)) {
    return res.status(400).json({ error: 'Neteisingas CV id' });
  }

  req.cvId = cvId;
  return next();
}

function validateCvBody(req, res, next) {
  const { name, email, phone, experience, education, skills } = req.body;
  const cvInput = { name, email, phone, experience, education, skills };

  const errors = validateCvInput(cvInput);
  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  req.cvInput = cvInput;
  return next();
}

function requireOwnedCv(forbiddenMessage) {
  return (req, res, next) => {
    const cv = db.prepare(SELECT_CV_BY_ID).get(req.cvId);
    if (!cv) {
      return res.status(404).json({ error: 'CV nerastas' });
    }

    if (cv.user_id !== req.user.id) {
      return res.status(403).json({ error: forbiddenMessage });
    }

    return next();
  };
}

// --- Maršrutai ---

router.get('/', authMiddleware, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM cvs WHERE user_id = ? ORDER BY datetime(created_at) DESC, id DESC')
    .all(req.user.id);

  return res.status(200).json(rows.map((row) => ({ ...toCv(row), updated_at: row.updated_at })));
});

router.post('/', authMiddleware, validateCvBody, (req, res) => {
  const result = db.prepare(`
      INSERT INTO cvs (user_id, name, email, phone, experience, education, skills)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(req.user.id, ...toCvColumns(req.cvInput));

  const cv = db.prepare(SELECT_CV_BY_ID).get(result.lastInsertRowid);
  return res.status(201).json(toCv(cv));
});

router.put(
  '/:id',
  authMiddleware,
  requireValidCvId,
  validateCvBody,
  requireOwnedCv('Neturite teisės redaguoti šio CV'),
  (req, res) => {
    db.prepare(`
      UPDATE cvs SET name = ?, email = ?, phone = ?, experience = ?, education = ?, skills = ?
      WHERE id = ?
    `).run(...toCvColumns(req.cvInput), req.cvId);

    const updated = db.prepare(SELECT_CV_BY_ID).get(req.cvId);
    return res.status(200).json(toCv(updated));
  }
);

router.delete(
  '/:id',
  authMiddleware,
  requireValidCvId,
  requireOwnedCv('Neturite teisės ištrinti šio CV'),
  (req, res) => {
    db.prepare('DELETE FROM cvs WHERE id = ?').run(req.cvId);
    return res.status(200).json({ message: 'CV ištrintas' });
  }
);

// Vienas klaidų apdorojimas vietoj 4 try/catch blokų.
// Express 5 perduoda čia visas handlerių ir middleware išimtis.
router.use((err, req, res, next) => {
  console.error(err);
  return res.status(500).json({ error: 'Serverio klaida' });
});

module.exports = router;
