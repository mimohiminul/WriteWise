const axios = require('axios');
require('dotenv').config();

class OpenRouterService {
  constructor() {
    this.apiKey = process.env.OPENROUTER_API_KEY;
    this.baseURL = 'https://openrouter.ai/api/v1';

    // ============================================================
    // FREE MODEL ROUTER
    // ============================================================
    // OpenRouter automatically selects an available free model.
    this.defaultModel = 'openrouter/free';

    // Keep responses short and fast.
    this.defaultMaxTokens = 500;
  }

  // ============================================================
  // CORE MODEL CALL
  // ============================================================

  async callModel(messages, model = null, options = {}) {
    if (!this.apiKey) {
      throw new Error(
        'OPENROUTER_API_KEY is missing in the server .env file.'
      );
    }

    const selectedModel = model || this.defaultModel;

    const maxTokens = Number.isFinite(options.max_tokens)
      ? Math.min(Math.max(options.max_tokens, 150), 500)
      : this.defaultMaxTokens;

    try {
      const response = await axios.post(
        `${this.baseURL}/chat/completions`,
        {
          model: selectedModel,
          messages,
          temperature:
            typeof options.temperature === 'number'
              ? options.temperature
              : 0.4,
          max_tokens: maxTokens
        },
        {
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'http://localhost:3000',
            'X-Title': 'WriteWise'
          },
          timeout: 45000
        }
      );

      const content =
        response?.data?.choices?.[0]?.message?.content;

      if (!content) {
        throw new Error(
          'OpenRouter returned an empty response.'
        );
      }

      return content;
    } catch (error) {
      const status = error?.response?.status;
      const data = error?.response?.data;

      console.error(
        '========== OPENROUTER ERROR =========='
      );

      console.error(
        'Status:',
        status || 'Unknown'
      );

      console.error(
        'Message:',
        data?.error?.message || error.message
      );

      if (status === 402) {
        throw new Error(
          'OpenRouter free model is currently unavailable or the API key has insufficient access.'
        );
      }

      if (status === 429) {
        throw new Error(
          'OpenRouter free-model rate limit reached. Please try again shortly.'
        );
      }

      console.error(
        'Response:',
        data || ''
      );

      console.error(
        '========================================'
      );

      throw error;
    }
  }

  // ============================================================
  // HELPER: EXTRACT JSON
  // ============================================================

  parseJSON(response) {
    if (!response) {
      return null;
    }

    try {
      return JSON.parse(response);
    } catch {}

    const fenced = response.match(
      /```(?:json)?\s*([\s\S]*?)\s*```/i
    );

    if (fenced?.[1]) {
      try {
        return JSON.parse(fenced[1].trim());
      } catch {}
    }

    const objectMatch = response.match(
      /\{[\s\S]*\}/
    );

    if (objectMatch?.[0]) {
      try {
        return JSON.parse(objectMatch[0]);
      } catch {}
    }

    return null;
  }

  // ============================================================
  // GRAMMAR CHECK
  // ============================================================

  async checkGrammar(text) {
    if (!text || text.trim().length === 0) {
      return {
        errors: [],
        summary: 'No text to check'
      };
    }

    const safeText = text
      .replace(/\u0000/g, '')
      .slice(0, 6000);

    const prompt = `
Check the following text for grammar, spelling and punctuation errors.

TEXT:
${safeText}

Return ONLY JSON.

Format:
{
  "errors": [
    {
      "type": "grammar",
      "original": "wrong text",
      "suggestion": "correct text",
      "explanation": "short explanation"
    }
  ],
  "summary": "short summary"
}

If there are no errors:
{
  "errors": [],
  "summary": "No errors found."
}

Keep explanations very short.
`;

    const response = await this.callModel(
      [
        {
          role: 'system',
          content:
            'You are a concise professional grammar checker. Return JSON only.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      null,
      {
        temperature: 0.1,
        max_tokens: 400
      }
    );

    const parsed = this.parseJSON(response);

    if (parsed) {
      return {
        errors: Array.isArray(parsed.errors)
          ? parsed.errors
          : [],
        summary:
          parsed.summary ||
          'Grammar check complete.'
      };
    }

    return {
      errors: [],
      summary:
        response ||
        'Grammar check complete.'
    };
  }

  // ============================================================
  // IMPROVE WRITING
  // ============================================================

  async improveWriting(
    text,
    style = 'professional'
  ) {
    if (!text || text.trim().length === 0) {
      return {
        original: '',
        improved: '',
        changes: [],
        explanation: 'No text'
      };
    }

    const safeText = text
      .replace(/\u0000/g, '')
      .slice(0, 6000);

    const safeStyle = String(
      style || 'professional'
    ).slice(0, 40);

    const prompt = `
Rewrite the following text in a ${safeStyle} style.

TEXT:
${safeText}

Return ONLY JSON:

{
  "original": "original text",
  "improved": "improved text",
  "changes": ["short change 1", "short change 2"],
  "explanation": "short explanation"
}

Keep the improved version concise.
`;

    const response = await this.callModel(
      [
        {
          role: 'system',
          content:
            'You are a professional writing editor. Return concise JSON only.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      null,
      {
        temperature: 0.4,
        max_tokens: 450
      }
    );

    const parsed = this.parseJSON(response);

    if (parsed) {
      return {
        original:
          parsed.original || text,
        improved:
          parsed.improved || text,
        changes:
          Array.isArray(parsed.changes)
            ? parsed.changes
            : [],
        explanation:
          parsed.explanation || ''
      };
    }

    return {
      original: text,
      improved: response || text,
      changes: [],
      explanation: ''
    };
  }

  // ============================================================
  // SUMMARIZE
  // ============================================================

  async summarize(
    text,
    length = 'medium'
  ) {
    if (!text || text.trim().length === 0) {
      return {
        summary: 'No text to summarize',
        keyPoints: [],
        wordCount: {
          original: 0,
          summary: 0
        }
      };
    }

    const safeText = text
      .replace(/\u0000/g, '')
      .slice(0, 8000);

    const lengthMap = {
      short: '2 sentences',
      medium: '1 short paragraph',
      long: '2 short paragraphs'
    };

    const requestedLength =
      lengthMap[length] ||
      lengthMap.medium;

    const prompt = `
Summarize this text in ${requestedLength}.

TEXT:
${safeText}

Return ONLY JSON:

{
  "summary": "short summary",
  "keyPoints": ["point 1", "point 2"],
  "wordCount": {
    "original": 0,
    "summary": 0
  }
}

Keep it concise.
`;

    const response = await this.callModel(
      [
        {
          role: 'system',
          content:
            'You are a concise professional summarizer. Return JSON only.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      null,
      {
        temperature: 0.2,
        max_tokens: 400
      }
    );

    const parsed = this.parseJSON(response);

    if (parsed) {
      return {
        summary:
          parsed.summary || response,
        keyPoints:
          Array.isArray(parsed.keyPoints)
            ? parsed.keyPoints
            : [],
        wordCount: {
          original:
            Number(
              parsed?.wordCount?.original
            ) ||
            text.trim().split(/\s+/).length,
          summary:
            Number(
              parsed?.wordCount?.summary
            ) ||
            String(
              parsed.summary || response
            )
              .trim()
              .split(/\s+/)
              .length
        }
      };
    }

    return {
      summary: response,
      keyPoints: [],
      wordCount: {
        original:
          text.trim().split(/\s+/).length,
        summary:
          response
            .trim()
            .split(/\s+/).length
      }
    };
  }

  // ============================================================
  // MAKE SHORTER
  // ============================================================

  async makeShorter(text) {
    if (!text || text.trim().length === 0) {
      return {
        original: '',
        shortened: '',
        wordCountReduction: '0%',
        keyPoints: []
      };
    }

    const safeText = text
      .replace(/\u0000/g, '')
      .slice(0, 7000);

    const prompt = `
Shorten the following text while preserving its main meaning.

TEXT:
${safeText}

Return ONLY JSON:

{
  "original": "original text",
  "shortened": "shortened text",
  "wordCountReduction": "percentage",
  "keyPoints": ["point 1", "point 2"]
}

Keep the shortened text natural and concise.
`;

    const response = await this.callModel(
      [
        {
          role: 'system',
          content:
            'You are a concise professional editor. Return JSON only.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      null,
      {
        temperature: 0.3,
        max_tokens: 400
      }
    );

    const parsed = this.parseJSON(response);

    if (parsed) {
      return {
        original:
          parsed.original || text,
        shortened:
          parsed.shortened || text,
        wordCountReduction:
          parsed.wordCountReduction ||
          '0%',
        keyPoints:
          Array.isArray(parsed.keyPoints)
            ? parsed.keyPoints
            : []
      };
    }

    return {
      original: text,
      shortened: response || text,
      wordCountReduction: '0%',
      keyPoints: []
    };
  }

  // ============================================================
  // GENERATE IDEAS
  // ============================================================

  async generateIdeas(
    topic,
    count = 5
  ) {
    if (!topic) {
      return {
        ideas: []
      };
    }

    const safeTopic = String(topic)
      .replace(/\u0000/g, '')
      .slice(0, 1500);

    const safeCount = Math.min(
      Math.max(Number(count) || 5, 1),
      3
    );

    const prompt = `
Generate ${safeCount} creative writing ideas about:

${safeTopic}

Return ONLY JSON:

{
  "ideas": [
    {
      "title": "short title",
      "description": "one short sentence",
      "category": "category"
    }
  ]
}

Keep each idea concise.
`;

    const response = await this.callModel(
      [
        {
          role: 'system',
          content:
            'You are a concise creative writing assistant. Return JSON only.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      null,
      {
        temperature: 0.8,
        max_tokens: 450
      }
    );

    const parsed = this.parseJSON(response);

    if (parsed) {
      return {
        ideas:
          Array.isArray(parsed.ideas)
            ? parsed.ideas
            : []
      };
    }

    return {
      ideas: []
    };
  }

  // ============================================================
  // CHAT WITH AI
  // ============================================================

  async chat(
    question,
    context
  ) {
    if (
      !question ||
      question.trim().length === 0
    ) {
      return {
        response:
          'Please ask a question.'
      };
    }

    const safeQuestion = String(question)
      .replace(/\u0000/g, '')
      .slice(0, 2000);

    const safeContext = String(
      context || ''
    )
      .replace(/\u0000/g, '')
      .slice(0, 5000);

    const prompt = `
You are the AI assistant inside WriteWise.

Answer the user's question using the document context when useful.

DOCUMENT:
${safeContext || 'No document context available.'}

USER QUESTION:
${safeQuestion}

Give a direct, helpful and concise answer.
Do not mention APIs, models, tokens or internal implementation.
`;

    const response = await this.callModel(
      [
        {
          role: 'system',
          content:
            'You are WriteWise AI Assistant. Be concise, helpful and professional.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      null,
      {
        temperature: 0.5,
        max_tokens: 450
      }
    );

    return {
      response:
        response ||
        'Sorry, I could not generate a response.'
    };
  }
}

module.exports = new OpenRouterService();