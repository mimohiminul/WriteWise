// server/routes/users.js - Create this new file
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const auth = require('../middleware/auth');

// ============================================
// UPDATE PROFILE
// ============================================
router.put('/profile', auth, async (req, res) => {
  try {
    const db = req.app.locals.db;
    const userId = req.user.id;
    const { username, bio, currentPassword, newPassword } = req.body;

    let updateFields = [];
    let queryParams = [];

    if (username) {
      updateFields.push('username = ?');
      queryParams.push(username);
    }

    if (bio !== undefined) {
      updateFields.push('bio = ?');
      queryParams.push(bio);
    }

    if (currentPassword && newPassword) {
      // Verify current password
      const [users] = await db.query(
        'SELECT password FROM users WHERE id = ?',
        [userId]
      );
      
      if (users.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }

      const isValid = await bcrypt.compare(currentPassword, users[0].password);
      if (!isValid) {
        return res.status(400).json({ error: 'Current password is incorrect' });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      updateFields.push('password = ?');
      queryParams.push(hashedPassword);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    queryParams.push(userId);
    await db.query(
      `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
      queryParams
    );

    const [updated] = await db.query(
      'SELECT id, username, email, bio FROM users WHERE id = ?',
      [userId]
    );

    res.json({ 
      message: 'Profile updated successfully',
      user: updated[0]
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

module.exports = router;