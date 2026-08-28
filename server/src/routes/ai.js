const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');
const auth = require('../middleware/auth');

// All AI routes require authentication
router.use(auth);

router.post('/grammar', aiController.checkGrammar);
router.post('/improve', aiController.improveWriting);
router.post('/summarize', aiController.summarize);
router.post('/chat', aiController.chat);
router.post('/ideas', aiController.generateIdeas);
router.post('/shorter', aiController.makeShorter);

module.exports = router;