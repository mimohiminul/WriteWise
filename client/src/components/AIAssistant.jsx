import React, { useState, useEffect, useRef } from 'react';
import { checkGrammar, improveWriting, summarizeText, aiChat, generateIdeas, makeShorter } from '../services/api';
import './AIAssistant.css';

const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
const AIAssistant = ({ documentContent, onApplySuggestion }) => {
  const [activeTab, setActiveTab] = useState('assistant');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [chatHistory, setChatHistory] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const analysisTimeout = useRef(null);

  // Auto-analyze document for grammar/spelling
  useEffect(() => {
    if (!isBrowser) return;
    if (documentContent && documentContent.trim().length > 20) {
      clearTimeout(analysisTimeout.current);
      analysisTimeout.current = setTimeout(() => {
        autoAnalyze(documentContent);
      }, 2000);
    }
  }, [documentContent]);

  const autoAnalyze = async (text) => {
  if (isAnalyzing) return;
  setIsAnalyzing(true);
  console.log('🔍 Auto-analyze started for text length:', text?.length);
  
  try {
    const result = await checkGrammar(text);
    console.log('📊 Full API Response:', result);
    console.log('📊 Result data:', result.data);
    console.log('📊 Errors array:', result.data?.errors);
    
    if (result.data && result.data.errors && result.data.errors.length > 0) {
      console.log(`✅ Found ${result.data.errors.length} errors:`, result.data.errors);
      setSuggestions(result.data.errors);
    } else {
      console.log('✅ No errors found or empty response');
      setSuggestions([]);
    }
  } catch (error) {
    console.error('❌ Auto-analyze error:', error);
    setSuggestions([]);
  }
  setIsAnalyzing(false);
  console.log('🔍 Auto-analyze complete');
};

  const handleQuickAction = async (action) => {
    setLoading(true);
    setResponse(null);
    try {
      let result;
      switch (action) {
        case 'grammar':
          result = await checkGrammar(documentContent);
          setSuggestions(result.data.errors || []);
          setResponse({ 
            type: 'grammar', 
            data: result.data,
            summary: result.data.summary || 'Grammar check complete.'
          });
          break;
        case 'improve':
          result = await improveWriting(documentContent);
          console.log('📊 Improve response:', result.data);
          setResponse({ 
            type: 'improve', 
            data: result.data,
            improved: result.data.improved,
    // Also pass the full data for apply
           original: result.data.original,
           changes: result.data.changes,
           explanation: result.data.explanation
          });
          break;
        case 'summarize':
          result = await summarizeText(documentContent);
          setResponse({ 
            type: 'summarize', 
            data: result.data,
            summary: result.data.summary 
          });
          break;
        case 'shorter':
          result = await makeShorter(documentContent);
          console.log('📊 Shorter response:', result.data);
          setResponse({ 
           type: 'shorter', 
           data: result.data,
           shortened: result.data.shortened,
           original: result.data.original,
           wordCountReduction: result.data.wordCountReduction,
           keyPoints: result.data.keyPoints
          });
          break;
        case 'ideas':
          const topic = documentContent.split(' ').slice(0, 10).join(' ');
          result = await generateIdeas(topic);
          setResponse({ 
            type: 'ideas', 
            data: result.data,
            ideas: result.data.ideas 
          });
          break;
        default:
          break;
      }
    } catch (error) {
      console.error('Quick action error:', error);
      setResponse({ type: 'error', message: 'Failed to process. Please try again.' });
    }
    setLoading(false);
  };

  const handleChatSubmit = async (e) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    const userMessage = prompt;
    setPrompt('');
    setLoading(true);

    // Add user message to chat
    setChatHistory(prev => [...prev, { role: 'user', content: userMessage }]);

    try {
      const result = await aiChat(userMessage, documentContent);
      const aiResponse = result.data.response;
      
      // Add AI response to chat
      setChatHistory(prev => [...prev, { role: 'assistant', content: aiResponse }]);
    } catch (error) {
      console.error('Chat error:', error);
      setChatHistory(prev => [...prev, { role: 'assistant', content: 'Sorry, I encountered an error. Please try again.' }]);
    }
    setLoading(false);
  };

  // In the grammar check response handler
const handleApplySuggestion = (suggestion) => {
  if (onApplySuggestion) {
    // Pass the full suggestion object with original and suggestion
    onApplySuggestion({
      original: suggestion.original,
      suggestion: suggestion.suggestion,
      type: suggestion.type
    });
  }
};

const renderSuggestions = () => {
  console.log('📝 Rendering suggestions, count:', suggestions.length);
  
  if (suggestions.length === 0) {
    return (
      <div className="ai-empty-state">
        <span className="ai-empty-icon">✅</span>
        <p>No issues found. Your writing looks great!</p>
      </div>
    );
  }

  //Added return statement 
  return suggestions.map((suggestion, index) => (
    <div key={index} className="ai-suggestion-card">
      <div className="ai-suggestion-type">
        <span className={`type-badge ${suggestion.type || 'issue'}`}>
          {(suggestion.type || 'issue').toUpperCase()}
        </span>
      </div>
      <div className="ai-suggestion-content">
        <p className="ai-suggestion-original">"{suggestion.original}"</p>
        <p className="ai-suggestion-fix">→ "{suggestion.suggestion}"</p>
        <p className="ai-suggestion-explanation">{suggestion.explanation}</p>
      </div>
      <button 
        className="ai-apply-btn"
        onClick={() => handleApplySuggestion(suggestion)}
      >
        Apply
      </button>
    </div>
  ));
};

  const renderResponse = () => {
    if (!response) return null;

    switch (response.type) {
      case 'grammar':
        return (
          <div className="ai-response-card">
            <h4>📋 Grammar Check Results</h4>
            <p className="ai-response-summary">{response.summary}</p>
            {response.data.errors && response.data.errors.length > 0 ? (
              <div className="ai-response-suggestions">
                {response.data.errors.map((err, i) => (
                  <div key={i} className="ai-response-item">
                    <span className="ai-response-badge">{err.type}</span>
                    <p>"{err.original}" → "{err.suggestion}"</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="ai-no-issues">✨ No issues found!</p>
            )}
          </div>
        );

      case 'improve':
        return (
          <div className="ai-response-card">
            <h4>✍️ Improved Version</h4>
            <div className="ai-improve-compare">
              <div className="ai-original-text">
                <strong>Original:</strong>
                <p>{response.data.original}</p>
              </div>
              <div className="ai-improved-text">
                <strong>Improved:</strong>
                <p className="ai-improved-highlight">{response.data.improved}</p>
              </div>
            </div>
            {response.data.changes && response.data.changes.length > 0 && (
              <div className="ai-changes-list">
                <strong>Changes made:</strong>
                <ul>
                  {response.data.changes.map((change, i) => (
                    <li key={i}>{change}</li>
                  ))}
                </ul>
              </div>
            )}
            <button 
              className="ai-apply-suggestion-btn"
              onClick={() => onApplySuggestion({ improved: response.data.improved })}
            >
              Apply Improvement
            </button>
          </div>
        );

      case 'summarize':
        return (
          <div className="ai-response-card">
            <h4>📄 Summary</h4>
            <div className="ai-summary-content">
              <p>{response.summary}</p>
            </div>
            {response.data.keyPoints && response.data.keyPoints.length > 0 && (
              <div className="ai-key-points">
                <strong>Key Points:</strong>
                <ul>
                  {response.data.keyPoints.map((point, i) => (
                    <li key={i}>{point}</li>
                  ))}
                </ul>
              </div>
            )}
            {response.data.wordCount && (
              <div className="ai-word-count">
                <span>Original: {response.data.wordCount.original} words</span>
                <span>Summary: {response.data.wordCount.summary} words</span>
              </div>
            )}
          </div>
        );

      case 'shorter':
        return (
          <div className="ai-response-card">
            <h4>📏 Shortened Version</h4>
            <div className="ai-shorter-compare">
              <div className="ai-original-text">
                <strong>Original ({response.data.wordCountReduction}):</strong>
                <p>{response.data.original}</p>
              </div>
              <div className="ai-shortened-text">
                <strong>Shortened:</strong>
                <p>{response.data.shortened}</p>
              </div>
            </div>
            {response.data.keyPoints && response.data.keyPoints.length > 0 && (
              <div className="ai-key-points">
                <strong>Key Points:</strong>
                <ul>
                  {response.data.keyPoints.map((point, i) => (
                    <li key={i}>{point}</li>
                  ))}
                </ul>
              </div>
            )}
            <button 
              className="ai-apply-suggestion-btn"
              onClick={() => onApplySuggestion({ shortened: response.data.shortened })}
            >
              Apply Shortened Version
            </button>
          </div>
        );

      case 'ideas':
        return (
          <div className="ai-response-card">
            <h4>💡 Ideas</h4>
            {response.ideas && response.ideas.length > 0 ? (
              <div className="ai-ideas-grid">
                {response.ideas.map((idea, i) => (
                  <div key={i} className="ai-idea-card">
                    <h5>{idea.title}</h5>
                    <p>{idea.description}</p>
                    <span className="ai-idea-category">{idea.category}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p>No ideas generated.</p>
            )}
          </div>
        );

      case 'error':
        return (
          <div className="ai-response-card ai-error">
            <p>{response.message}</p>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="ai-assistant">
      {/* Tabs */}
      <div className="ai-tabs">
        <button 
          className={`ai-tab ${activeTab === 'assistant' ? 'active' : ''}`}
          onClick={() => setActiveTab('assistant')}
        >
          <span className="tab-icon">🤖</span> Assistant
        </button>
        <button 
          className={`ai-tab ${activeTab === 'review' ? 'active' : ''}`}
          onClick={() => setActiveTab('review')}
        >
          <span className="tab-icon">🔍</span> Review
        </button>
        <button 
          className={`ai-tab ${activeTab === 'rewrite' ? 'active' : ''}`}
          onClick={() => setActiveTab('rewrite')}
        >
          <span className="tab-icon">✍️</span> Rewrite
        </button>
      </div>

      {/* Content based on active tab */}
      <div className="ai-content">
        {activeTab === 'review' && (
          <div className="ai-review-section">
            <div className="ai-section-header">
              <h4>📋 Grammar & Spelling Check</h4>
              {isAnalyzing && <span className="ai-analyzing">Analyzing...</span>}
              <button 
                className="ai-refresh-btn" 
                onClick={() => autoAnalyze(documentContent)}
                disabled={isAnalyzing}
                title="Re-check grammar"
               >
                🔄
              </button>
              {!isAnalyzing && suggestions.length > 0 && (
                <span className="ai-issue-count">{suggestions.length} issues found</span>
               )}
            </div>
            <div className="ai-suggestions-list">
              {renderSuggestions()}
            </div>
          </div>
        )}

        {activeTab === 'rewrite' && (
          <div className="ai-rewrite-section">
            <div className="ai-quick-actions">
              <button onClick={() => handleQuickAction('improve')} className="ai-quick-action">
                <span className="action-icon">✍️</span> Improve Writing
              </button>
              <button onClick={() => handleQuickAction('summarize')} className="ai-quick-action">
                <span className="action-icon">📋</span> Summarize
              </button>
              <button onClick={() => handleQuickAction('shorter')} className="ai-quick-action">
                <span className="action-icon">📏</span> Make Shorter
              </button>
              <button onClick={() => handleQuickAction('ideas')} className="ai-quick-action">
                <span className="action-icon">💡</span> Generate Ideas
              </button>
            </div>

            {loading && (
              <div className="ai-loading">
                <div className="ai-spinner"></div>
                <p>Processing...</p>
              </div>
            )}

            {renderResponse()}
          </div>
        )}

        {activeTab === 'assistant' && (
          <div className="ai-chat-section">
            <div className="ai-chat-history">
              {chatHistory.length === 0 ? (
                <div className="ai-chat-empty">
                  <span className="ai-chat-icon">💬</span>
                  <p>Ask me anything about your document!</p>
                </div>
              ) : (
                chatHistory.map((msg, index) => (
                  <div key={index} className={`ai-chat-message ${msg.role}`}>
                    <div className="ai-chat-avatar">
                      {msg.role === 'user' ? '👤' : '🤖'}
                    </div>
                    <div className="ai-chat-bubble">
                      <p>{msg.content}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleChatSubmit} className="ai-chat-input">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleChatSubmit(e);
                  }
                }}
                placeholder="Ask anything about your document..."
                rows={1}
              />
              <button type="submit" disabled={loading}>
                {loading ? '⏳' : '➤'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

export default AIAssistant;