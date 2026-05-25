const express = require('express');
const { z } = require('zod');
const pool = require('../db');
const authenticate = require('../middleware/auth');
const { encrypt, decrypt } = require('../utils/encryption');

const router = express.Router();

// All /notes routes require a valid JWT
router.use(authenticate);

// ---------------------------------------------------------------------------
// Input validation
// ---------------------------------------------------------------------------
const createNoteSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255, 'Title too long'),
  // encryptedBody, clientIv, clientAuthTag come from the browser's Web Crypto layer
  encryptedBody: z.string().min(1, 'Encrypted body is required'),
  clientIv: z.string().min(1, 'clientIv is required'),
  clientAuthTag: z.string().min(1, 'clientAuthTag is required'),
});

// ---------------------------------------------------------------------------
// GET /notes  –  list all notes for the authenticated user
// ---------------------------------------------------------------------------
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, user_id, title, encrypted_content, iv, auth_tag, created_at
       FROM notes
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.user.userId]
    );

    // Decrypt the server-side envelope for each note so the client receives
    // the client-encrypted payload it originally sent.
    const notes = rows.map((row) => {
      const clientPayloadJson = decrypt({
        encryptedContent: row.encrypted_content,
        iv: row.iv,
        authTag: row.auth_tag,
      });
      const { encryptedBody, clientIv, clientAuthTag } = JSON.parse(clientPayloadJson);

      return {
        id: row.id,
        title: row.title,
        encryptedBody,
        clientIv,
        clientAuthTag,
        createdAt: row.created_at,
      };
    });

    res.json(notes);
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// POST /notes  –  create a new note
// ---------------------------------------------------------------------------
router.post('/', async (req, res, next) => {
  try {
    const result = createNoteSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ error: result.error.errors[0].message });
    }

    const { title, encryptedBody, clientIv, clientAuthTag } = result.data;

    // Wrap the client-side encrypted payload in a second AES-256-GCM layer
    // so the database never holds the client's ciphertext in the clear.
    const clientPayloadJson = JSON.stringify({ encryptedBody, clientIv, clientAuthTag });
    const { encryptedContent, iv, authTag } = encrypt(clientPayloadJson);

    const { rows } = await pool.query(
      `INSERT INTO notes (user_id, title, encrypted_content, iv, auth_tag)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, title, created_at`,
      [req.user.userId, title, encryptedContent, iv, authTag]
    );

    const note = rows[0];
    res.status(201).json({
      id: note.id,
      title: note.title,
      encryptedBody,
      clientIv,
      clientAuthTag,
      createdAt: note.created_at,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// DELETE /notes/:id  –  delete a note (only the owner may do this)
// ---------------------------------------------------------------------------
router.delete('/:id', async (req, res, next) => {
  try {
    const noteId = parseInt(req.params.id, 10);
    if (isNaN(noteId)) {
      return res.status(400).json({ error: 'Invalid note ID' });
    }

    // Fetch first to enforce ownership – never delete by id alone
    const { rows } = await pool.query(
      'SELECT id, user_id FROM notes WHERE id = $1',
      [noteId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    if (rows[0].user_id !== req.user.userId) {
      // Return 404 rather than 403 to avoid confirming the note exists
      return res.status(404).json({ error: 'Note not found' });
    }

    await pool.query('DELETE FROM notes WHERE id = $1', [noteId]);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
