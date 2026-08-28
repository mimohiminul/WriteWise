// server/routes/documents.js
const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const jwt = require('jsonwebtoken');
const { sendShareInviteEmail, sendWelcomeEmail } = require('../utils/mailer');

// ============================================
// AUTH MIDDLEWARE
// ============================================
const auth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
      req.user = { id: decoded.id };
      next();
    } catch (jwtError) {
      return res.status(401).json({ error: 'Invalid token' });
    }
  } catch (error) {
    return res.status(401).json({ error: 'Authentication failed' });
  }
};

// ============================================
// GET ALL DOCUMENTS (Owned + Shared)
// ============================================
router.get('/', auth, async (req, res) => {
  try {
    const db = req.app.locals.db;
    const userId = req.user.id;

    console.log(`📄 GET ALL DOCUMENTS for user ${userId}`);

    const [owned] = await db.query(
      `SELECT d.id, d.title, d.content, d.is_starred, d.created_at, d.updated_at,
              u.username AS owner_name
       FROM documents d
       LEFT JOIN users u ON d.owner_id = u.id
       WHERE d.owner_id = ? AND d.is_deleted = 0
       ORDER BY d.updated_at DESC`,
      [userId]
    );

    const [shared] = await db.query(
      `SELECT d.id, d.title, d.content, d.is_starred, d.created_at, d.updated_at,
              u.username AS owner_name, c.permission
       FROM documents d
       JOIN users u ON d.owner_id = u.id
       JOIN collaborators c ON d.id = c.document_id
       WHERE c.user_id = ? AND d.is_deleted = 0
       ORDER BY d.updated_at DESC`,
      [userId]
    );

    const allDocuments = [...owned, ...shared];
    const uniqueDocs = [];
    const seenIds = new Set();
    for (const doc of allDocuments) {
      if (!seenIds.has(doc.id)) {
        seenIds.add(doc.id);
        uniqueDocs.push(doc);
      }
    }

    console.log(`✅ Found ${uniqueDocs.length} documents for user ${userId}`);
    res.json(uniqueDocs);

  } catch (error) {
    console.error('❌ Get documents error:', error);
    res.status(500).json({ error: 'Failed to fetch documents' });
  }
});

// ============================================
// GET TRASH DOCUMENTS
// ============================================
router.get('/trash', auth, async (req, res) => {
  try {
    const db = req.app.locals.db;
    const userId = req.user.id;

    const [documents] = await db.query(
      `SELECT id, title, content, deleted_at, created_at, updated_at
       FROM documents 
       WHERE owner_id = ? AND is_deleted = 1
       ORDER BY deleted_at DESC`,
      [userId]
    );

    res.json(documents);
  } catch (error) {
    console.error('Error fetching trash:', error);
    res.status(500).json({ error: 'Failed to fetch trash' });
  }
});

// ============================================
// GET STARRED DOCUMENTS
// ============================================
router.get('/starred', auth, async (req, res) => {
  try {
    const db = req.app.locals.db;
    const userId = req.user.id;

    const [documents] = await db.query(
      `SELECT id, title, content, is_starred, created_at, updated_at 
       FROM documents 
       WHERE owner_id = ? AND is_deleted = 0 AND is_starred = 1
       ORDER BY updated_at DESC`,
      [userId]
    );

    res.json(documents);
  } catch (error) {
    console.error('Error fetching starred documents:', error);
    res.status(500).json({ error: 'Failed to fetch starred documents' });
  }
});

// ============================================
// GET DOCUMENTS SHARED WITH ME
// ============================================
router.get('/shared-with-me', auth, async (req, res) => {
  try {
    const db = req.app.locals.db;
    const userId = req.user.id;

    console.log(`📄 GET SHARED DOCUMENTS for user ${userId}`);

    const [documents] = await db.query(
      `SELECT d.id, d.title, d.content, d.created_at, d.updated_at,
              u.username AS owner_name, c.permission
       FROM collaborators c
       JOIN documents d ON d.id = c.document_id
       JOIN users u ON u.id = d.owner_id
       WHERE c.user_id = ? AND d.is_deleted = 0
       ORDER BY d.updated_at DESC`,
      [userId]
    );

    console.log(`✅ Found ${documents.length} shared documents`);
    res.json(documents);

  } catch (error) {
    console.error('Error fetching shared documents:', error);
    res.status(500).json({ error: 'Failed to fetch shared documents' });
  }
});

// ============================================
// GET SINGLE DOCUMENT
// ============================================
router.get('/:id', auth, async (req, res) => {
  try {
    const db = req.app.locals.db;
    const userId = req.user.id;
    const documentId = req.params.id;

    console.log(`📄 GET DOCUMENT: ${documentId} by user ${userId}`);

    const [owned] = await db.query(
      `SELECT d.*, u.username AS owner_name 
       FROM documents d
       LEFT JOIN users u ON d.owner_id = u.id
       WHERE d.id = ? AND d.owner_id = ? AND d.is_deleted = 0`,
      [documentId, userId]
    );

    if (owned.length > 0) {
      console.log(`✅ User ${userId} is OWNER of document ${documentId}`);
      return res.json(owned[0]);
    }

    const [shared] = await db.query(
      `SELECT d.*, u.username AS owner_name, c.permission
       FROM documents d
       LEFT JOIN users u ON d.owner_id = u.id
       JOIN collaborators c ON d.id = c.document_id
       WHERE d.id = ? AND c.user_id = ? AND d.is_deleted = 0`,
      [documentId, userId]
    );

    if (shared.length > 0) {
      console.log(`✅ User ${userId} is COLLABORATOR of document ${documentId}`);
      return res.json(shared[0]);
    }

    console.log(`❌ Document ${documentId} not found for user ${userId}`);
    return res.status(404).json({ error: 'Document not found' });

  } catch (error) {
    console.error('❌ Get document error:', error);
    res.status(500).json({ error: 'Failed to fetch document' });
  }
});

// ============================================
// CREATE NEW DOCUMENT
// ============================================
router.post('/', auth, async (req, res) => {
  try {
    const db = req.app.locals.db;
    const userId = req.user.id;
    const { title, content } = req.body;
    const documentId = uuidv4();

    await db.query(
      `INSERT INTO documents (id, title, content, owner_id, is_starred, is_deleted) 
       VALUES (?, ?, ?, ?, 0, 0)`,
      [documentId, title || 'Untitled Document', content || '', userId]
    );

    res.status(201).json({
      id: documentId,
      message: 'Document created successfully'
    });
  } catch (error) {
    console.error('Error creating document:', error);
    res.status(500).json({ error: 'Failed to create document' });
  }
});

// ============================================
// UPDATE DOCUMENT
// ============================================
router.put('/:id', auth, async (req, res) => {
  try {
    const db = req.app.locals.db;
    const userId = req.user.id;
    const documentId = req.params.id;
    const { title, content } = req.body;

    console.log(`📝 UPDATE DOCUMENT: ${documentId} by user ${userId}`);

    const [owned] = await db.query(
      'SELECT * FROM documents WHERE id = ? AND owner_id = ? AND is_deleted = 0',
      [documentId, userId]
    );

    const [collaborator] = await db.query(
      'SELECT permission FROM collaborators WHERE document_id = ? AND user_id = ?',
      [documentId, userId]
    );

    const isOwner = owned.length > 0;
    const isEditor = collaborator.length > 0 && collaborator[0].permission === 'edit';

    if (!isOwner && !isEditor) {
      return res.status(403).json({
        error: 'You do not have permission to edit this document'
      });
    }

    let updateQuery = 'UPDATE documents SET ';
    const updateParams = [];
    const updates = [];

    if (title !== undefined) {
      updates.push('title = ?');
      updateParams.push(title || 'Untitled Document');
    }

    if (content !== undefined) {
      updates.push('content = ?');
      updateParams.push(content || '');
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateQuery += updates.join(', ');
    updateQuery += ', updated_at = NOW() WHERE id = ? AND is_deleted = 0';
    updateParams.push(documentId);

    await db.query(updateQuery, updateParams);

    const [updated] = await db.query(
      'SELECT * FROM documents WHERE id = ?',
      [documentId]
    );

    res.json({
      success: true,
      message: 'Document updated successfully',
      document: updated[0]
    });

  } catch (error) {
    console.error('Update document error:', error);
    res.status(500).json({ error: 'Failed to update document' });
  }
});

// ============================================
// TOGGLE STAR STATUS
// ============================================
router.post('/:id/star', auth, async (req, res) => {
  try {
    const db = req.app.locals.db;
    const userId = req.user.id;
    const documentId = req.params.id;

    const [docs] = await db.query(
      `SELECT is_starred FROM documents 
       WHERE id = ? AND owner_id = ? AND is_deleted = 0`,
      [documentId, userId]
    );

    if (docs.length === 0) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const newStarStatus = docs[0].is_starred ? 0 : 1;

    await db.query(
      `UPDATE documents 
       SET is_starred = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND owner_id = ?`,
      [newStarStatus, documentId, userId]
    );

    res.json({ 
      message: newStarStatus ? 'Document starred' : 'Document unstarred',
      is_starred: newStarStatus
    });
  } catch (error) {
    console.error('Error toggling star:', error);
    res.status(500).json({ error: 'Failed to toggle star status' });
  }
});

// ============================================
// SHARE DOCUMENT
// ============================================
router.post('/:id/share', auth, async (req, res) => {
  try {
    const db = req.app.locals.db;
    const userId = req.user.id;
    const documentId = req.params.id;
    const { email, permission, message } = req.body;

    console.log(`📤 Sharing document ${documentId} with ${email}`);

    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ error: 'A valid email is required' });
    }

    const normalizedPermission = permission === 'viewer' ? 'viewer' : 'editor';
    const dbPermission = normalizedPermission === 'viewer' ? 'view' : 'edit';

    const [access] = await db.query(
      `SELECT d.id, d.title, d.owner_id,
              c.permission AS collaborator_permission
       FROM documents d
       LEFT JOIN collaborators c ON d.id = c.document_id AND c.user_id = ?
       WHERE d.id = ? AND d.is_deleted = 0
       AND (
         d.owner_id = ? OR c.user_id = ?
       )`,
      [userId, documentId, userId, userId]
    );

    if (access.length === 0) {
      return res.status(404).json({ error: 'Document not found or you do not have access' });
    }

    const document = access[0];
    const isOwner = document.owner_id === userId;
    const hasEditPermission = document.collaborator_permission === 'edit';

    if (!isOwner && !hasEditPermission) {
      return res.status(403).json({ 
        error: 'You do not have permission to share this document. Only owners and editors can share.' 
      });
    }

    const [[inviter]] = await db.query('SELECT username, email FROM users WHERE id = ?', [userId]);

    if (inviter?.email && inviter.email.toLowerCase() === email.toLowerCase()) {
      return res.status(400).json({ error: "You can't share a document with yourself" });
    }

    const [[invitee]] = await db.query('SELECT id, username FROM users WHERE email = ?', [email.toLowerCase()]);

    let requiresSignup = false;

    if (invitee) {
      console.log(`✅ Adding user ${invitee.id} to collaborators for document ${documentId}`);
      
      await db.query(
        `INSERT INTO collaborators (document_id, user_id, permission, added_by)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE permission = VALUES(permission), updated_at = CURRENT_TIMESTAMP`,
        [documentId, invitee.id, dbPermission, userId]
      );
      
    } else {
      requiresSignup = true;
      console.log(`📧 User with email ${email} not found - they need to sign up`);
    }

    let emailResult = { sent: false };
    try {
      emailResult = await sendShareInviteEmail({
        to: email,
        documentTitle: document.title,
        inviterName: inviter?.username || 'Someone',
        documentId,
        permission: normalizedPermission,
        needsAccount: requiresSignup,
        message: message || ''
      });
      console.log(`📧 Email sent: ${emailResult.sent}`);
    } catch (emailError) {
      console.error('❌ Email error:', emailError.message);
    }

    res.json({
      message: invitee 
        ? (emailResult.sent ? 'Document shared successfully!' : 'Document shared (email not sent)')
        : (emailResult.sent 
            ? 'Invitation sent! They will get access when they sign up.'
            : 'User not found. Please ask them to sign up first.'),
      email,
      permission: normalizedPermission,
      requiresSignup,
      emailSent: emailResult.sent
    });

  } catch (error) {
    console.error('❌ Error sharing document:', error);
    res.status(500).json({ error: 'Failed to share document: ' + error.message });
  }
});

// ============================================
// SOFT DELETE
// ============================================
router.delete('/:id', auth, async (req, res) => {
  try {
    const db = req.app.locals.db;
    const userId = req.user.id;
    const documentId = req.params.id;

    console.log(`🗑️ DELETE DOCUMENT: ${documentId} by user ${userId}`);

    const [owned] = await db.query(
      'SELECT * FROM documents WHERE id = ? AND owner_id = ? AND is_deleted = 0',
      [documentId, userId]
    );

    const [collaborator] = await db.query(
      'SELECT permission FROM collaborators WHERE document_id = ? AND user_id = ?',
      [documentId, userId]
    );

    const isOwner = owned.length > 0;
    const isEditor = collaborator.length > 0 && collaborator[0].permission === 'edit';

    if (!isOwner && !isEditor) {
      return res.status(403).json({
        error: 'You do not have permission to delete this document'
      });
    }

    await db.query(
      `UPDATE documents 
       SET is_deleted = 1, deleted_at = NOW() 
       WHERE id = ? AND is_deleted = 0`,
      [documentId]
    );

    res.json({
      success: true,
      message: 'Document moved to trash'
    });

  } catch (error) {
    console.error('Delete document error:', error);
    res.status(500).json({ error: 'Failed to delete document' });
  }
});

// ============================================
// RESTORE FROM TRASH
// ============================================
router.post('/:id/restore', auth, async (req, res) => {
  try {
    const db = req.app.locals.db;
    const userId = req.user.id;
    const documentId = req.params.id;
    
    await db.query(
      `UPDATE documents 
       SET is_deleted = 0, 
           deleted_at = NULL 
       WHERE id = ? AND owner_id = ?`,
      [documentId, userId]
    );
    
    res.json({ message: 'Document restored from trash' });
  } catch (error) {
    console.error('Restore document error:', error);
    res.status(500).json({ error: 'Failed to restore document' });
  }
});

// ============================================
// PERMANENTLY DELETE
// ============================================
router.delete('/:id/permanent', auth, async (req, res) => {
  try {
    const db = req.app.locals.db;
    const userId = req.user.id;
    const documentId = req.params.id;
    
    await db.query(
      'DELETE FROM documents WHERE id = ? AND owner_id = ? AND is_deleted = 1',
      [documentId, userId]
    );
    
    res.json({ message: 'Document permanently deleted' });
  } catch (error) {
    console.error('Permanent delete error:', error);
    res.status(500).json({ error: 'Failed to permanently delete document' });
  }
});

// ============================================
// EMPTY TRASH
// ============================================
router.delete('/trash/empty', auth, async (req, res) => {
  try {
    const db = req.app.locals.db;
    const userId = req.user.id;

    await db.query(
      `DELETE FROM documents 
       WHERE owner_id = ? AND is_deleted = 1`,
      [userId]
    );

    res.json({ message: 'Trash emptied successfully' });
  } catch (error) {
    console.error('Error emptying trash:', error);
    res.status(500).json({ error: 'Failed to empty trash' });
  }
});

// ============================================
// SEARCH DOCUMENTS
// ============================================
router.get('/search/:query', auth, async (req, res) => {
  try {
    const db = req.app.locals.db;
    const userId = req.user.id;
    const searchQuery = `%${req.params.query}%`;

    const [documents] = await db.query(
      `SELECT id, title, content, is_starred, created_at, updated_at 
       FROM documents 
       WHERE owner_id = ? 
         AND is_deleted = 0 
         AND (title LIKE ? OR content LIKE ?)
       ORDER BY updated_at DESC`,
      [userId, searchQuery, searchQuery]
    );

    res.json(documents);
  } catch (error) {
    console.error('Error searching documents:', error);
    res.status(500).json({ error: 'Failed to search documents' });
  }
});

module.exports = router;