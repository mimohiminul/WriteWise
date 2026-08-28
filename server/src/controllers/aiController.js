const openrouterService = require('../services/openrouterService');

exports.checkGrammar = async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || text.trim().length === 0) {
      return res.json({ errors: [], summary: 'No text to check' });
    }
    const result = await openrouterService.checkGrammar(text);
    res.json(result);
  } catch (error) {
    console.error('Grammar check error:', error);
    res.status(500).json({ error: 'Failed to check grammar' });
  }
};

exports.improveWriting = async (req, res) => {
  try {
    const { text, style } = req.body;
    if (!text || text.trim().length === 0) {
      return res.json({ original: '', improved: '', changes: [], explanation: 'No text' });
    }
    const result = await openrouterService.improveWriting(text, style || 'professional');
    res.json(result);
  } catch (error) {
    console.error('Improve writing error:', error);
    res.status(500).json({ error: 'Failed to improve writing' });
  }
};

exports.summarize = async (req, res) => {
  try {
    const { text, length } = req.body;
    if (!text || text.trim().length === 0) {
      return res.json({ summary: 'No text to summarize', keyPoints: [], wordCount: { original: 0, summary: 0 } });
    }
    const result = await openrouterService.summarize(text, length);
    res.json(result);
  } catch (error) {
    console.error('Summarize error:', error);
    res.status(500).json({ error: 'Failed to summarize' });
  }
};

exports.chat = async (req, res) => {
  try {
    const { question, context } = req.body;
    if (!question) {
      return res.json({ response: 'Please ask a question.' });
    }
    const result = await openrouterService.chat(question, context || '');
    res.json(result);
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ error: 'Failed to chat' });
  }
};

exports.generateIdeas = async (req, res) => {
  try {
    const { topic, count } = req.body;
    if (!topic) {
      return res.json({ ideas: [] });
    }
    const result = await openrouterService.generateIdeas(topic, count || 5);
    res.json(result);
  } catch (error) {
    console.error('Generate ideas error:', error);
    res.status(500).json({ error: 'Failed to generate ideas' });
  }
};

exports.makeShorter = async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || text.trim().length === 0) {
      return res.json({ original: '', shortened: '', wordCountReduction: '0%', keyPoints: [] });
    }
    const result = await openrouterService.makeShorter(text);
    res.json(result);
  } catch (error) {
    console.error('Make shorter error:', error);
    res.status(500).json({ error: 'Failed to shorten text' });
  }
};