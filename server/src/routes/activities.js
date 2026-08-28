const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');

// Get recent activity for the logged-in user
router.get('/recent', auth, async (req, res) => {
  try {
    const db = req.app.locals.db;
    const userId = req.user.id;

    const [activities] = await db.query(
      `SELECT 
        a.id,
        a.action,
        a.document_name,
        a.created_at,
        u.username as user_name
      FROM activities a
      LEFT JOIN users u ON a.user_id = u.id
      WHERE a.user_id = ?
      ORDER BY a.created_at DESC
      LIMIT 5`,
      [userId]
    );

    res.json(activities);
  } catch (error) {
    console.error('Error fetching activities:', error);
    res.status(500).json({ error: 'Failed to fetch activities' });
  }
});

module.exports = router;