import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getDocument, createDocument, updateDocument, deleteDocument, restoreDocument, deletePermanent, shareDocument } from '../services/api';
import { checkGrammar, improveWriting, summarizeText, generateIdeas, makeShorter, aiChat } from '../services/api';
import socket from "../services/socket";
import AIAssistant from '../components/AIAssistant';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, BorderStyle } from 'docx';
import { saveAs } from 'file-saver';
import './Editor.css';

const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';

// ─── Remote Cursor Flag ────────────────────────────────────────────────
// ─── Remote Cursor Flag ────────────────────────────────────────────────
const RemoteCursorFlag = ({ cursor, editorRef }) => {
  const [pos, setPos] = useState(null);

  useEffect(() => {
    const root = editorRef.current;
    if (!root || cursor.offset === null || cursor.offset === undefined) {
      setPos(null);
      return;
    }

    // ✅ Add a small delay to ensure DOM is ready
    const timer = setTimeout(() => {
      const getTextNodes = (node) => {
        const nodes = [];
        if (node.nodeType === Node.TEXT_NODE) {
          nodes.push(node);
        } else {
          for (const child of node.childNodes) {
            nodes.push(...getTextNodes(child));
          }
        }
        return nodes;
      };

      const textNodes = getTextNodes(root);
      if (textNodes.length === 0) {
        setPos(null);
        return;
      }

      let charCount = 0;
      let targetNode = null;
      let targetOffset = 0;

      for (const node of textNodes) {
        const nodeText = node.textContent || '';
        const nodeLength = nodeText.length;
        
        if (cursor.offset <= charCount + nodeLength) {
          targetNode = node;
          targetOffset = cursor.offset - charCount;
          break;
        }
        charCount += nodeLength;
      }

      if (!targetNode && textNodes.length > 0) {
        targetNode = textNodes[textNodes.length - 1];
        targetOffset = targetNode.textContent?.length || 0;
      }

      if (!targetNode) {
        setPos(null);
        return;
      }

      try {
        const range = document.createRange();
        range.setStart(targetNode, Math.min(targetOffset, targetNode.textContent.length));
        range.collapse(true);

        const rect = range.getClientRects()[0];
        const rootRect = root.getBoundingClientRect();

        if (!rect) {
          setPos(null);
          return;
        }

        setPos({
          top: rect.top - rootRect.top + root.scrollTop,
          left: rect.left - rootRect.left,
          height: Math.max(20, rect.height || 20)
        });
      } catch (error) {
        setPos(null);
      }
    }, 50);

    return () => clearTimeout(timer);
  }, [cursor.offset, editorRef]);

  if (!pos) return null;

  return (
    <div
      className="remote-cursor-flag"
      style={{
        position: 'absolute',
        top: pos.top,
        left: pos.left,
        height: pos.height,
        width: '2px',
        background: cursor.color || '#6c4cf4',
        pointerEvents: 'none',
        zIndex: 20,
        transition: 'left 0.1s ease, top 0.1s ease'
      }}
    >
      <span
        style={{
          position: 'absolute',
          top: -18,
          left: -1,
          background: cursor.color || '#6c4cf4',
          color: '#fff',
          fontSize: '10px',
          padding: '2px 6px',
          borderRadius: '3px',
          whiteSpace: 'nowrap',
          fontWeight: 600,
          lineHeight: '14px',
          fontFamily: 'Inter, sans-serif',
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
        }}
      >
        {cursor.username || 'Guest'}
      </span>
    </div>
  );
};

const Editor = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  // ─── Document State ──────────────────────────────────────────────────
  const [title, setTitle] = useState('Untitled Document');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);
  const [error, setError] = useState('');
  const [documentId, setDocumentId] = useState(id || null);
  const [docOwner, setDocOwner] = useState(null);
  const [docPermission, setDocPermission] = useState('edit');
  
  // ─── UI State ──────────────────────────────────────────────────────
  const [isAiOpen, setIsAiOpen] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [wordCount, setWordCount] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [isTitleEditing, setIsTitleEditing] = useState(false);
  const [showWordCount, setShowWordCount] = useState(true);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(100);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [isReadingMode, setIsReadingMode] = useState(false);
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  
  // ─── Collaboration State ──────────────────────────────────────────
  const [collaborators, setCollaborators] = useState([]);
  const [typingUsers, setTypingUsers] = useState({});
  const [isConnected, setIsConnected] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareEmail, setShareEmail] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const [permission, setPermission] = useState("editor");
  const [shareLoading, setShareLoading] = useState(false);
  const [remoteCursors, setRemoteCursors] = useState({});
  
  // ─── Undo/Redo State ─────────────────────────────────────────────
  const [history, setHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [isUndoRedo, setIsUndoRedo] = useState(false);
  
  // ─── Font & Formatting State ─────────────────────────────────────
  const [fontFamily, setFontFamily] = useState('Inter');
  const [fontSize, setFontSize] = useState('16');
  const [textAlign, setTextAlign] = useState('left');
  const [lineHeight, setLineHeight] = useState('1.8');
  const [textColor, setTextColor] = useState('#16172b');
  const [highlightColor, setHighlightColor] = useState('transparent');
  
  // ─── Refs ──────────────────────────────────────────────────────────
  const saveTimeout = useRef(null);
  const titleInputRef = useRef(null);
  const editorRef = useRef(null);

  // Image import only: keep the editor selection while the file picker is open.
  const imageInputRef = useRef(null);
  const imageSelectionRef = useRef(null);

  const contentRef = useRef('');
  const titleRef = useRef('Untitled Document');
  const isNewDocument = !id || id === 'new';
  const isInitialLoad = useRef(true);
  const isLocalEdit = useRef(false);
  const isRemoteUpdate = useRef(false);
  const hasUnsavedChanges = useRef(false);
  const emitTimeout = useRef(null);
  const isLocalTyping = useRef(false);
  const pendingRemoteContent = useRef(null);
  const cursorEmitTimeout = useRef(null);
  const paginationTimeout = useRef(null);
  const isPaginating = useRef(false);
  const typingTimeoutRef = useRef(null);
  const contentStateTimeoutRef = useRef(null);
  const historyTimeoutRef = useRef(null);

  // ─── Keep refs updated ──────────────────────────────────────────────
  useEffect(() => {
    contentRef.current = content;
  }, [content]);

  useEffect(() => {
    titleRef.current = title;
  }, [title]);

  const getCurrentUserIdentity = () => {
    if (user?.id) {
      return { userId: user.id, username: user.username || user.name || user.email || 'Anonymous' };
    }
    try {
      const activeTab = localStorage.getItem('activeTab');
      const stored = JSON.parse(localStorage.getItem('user') || 'null');
      if (stored?.id && activeTab) {
        return { 
          userId: stored.id, 
          username: stored.username || stored.name || stored.email || 'Anonymous' 
        };
      }
    } catch {}
    const tempId = `anonymous-${Math.random().toString(36).substring(7)}`;
    return { userId: tempId, username: 'Anonymous' };
  };

  // ─── Font Options ─────────────────────────────────────────────────
  const fontOptions = [
    'Inter', 'Arial', 'Helvetica', 'Times New Roman', 'Georgia',
    'Poppins', 'Manrope', 'Roboto', 'Open Sans', 'Lato', 'Montserrat'
  ];
  const fontSizeOptions = ['12', '14', '16', '18', '20', '22', '24', '28', '32', '36', '48', '64'];

  // ─── Utility Functions ────────────────────────────────────────────
  const cleanEditorContent = (html) => {
    if (!html) return '';
    
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    
    const blockElements = tempDiv.querySelectorAll('div:not(table div), p, br, h1, h2, h3, h4, h5, h6, li');
    blockElements.forEach(el => {
      if (el.closest('table')) return;
      if (el.tagName === 'BR') {
        el.replaceWith('\n');
      } else {
        const text = el.textContent || '';
        if (text.trim()) {
          el.textContent = text + '\n';
        }
      }
    });
    
    let processedContent = '';
    const processNode = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        return node.textContent;
      }
      if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.tagName === 'TABLE') {
          return node.outerHTML;
        }
        let result = '';
        for (const child of node.childNodes) {
          result += processNode(child);
        }
        return result;
      }
      return '';
    };
    
    for (const child of tempDiv.childNodes) {
      processedContent += processNode(child);
    }
    
    const parts = processedContent.split(/(<table[^>]*>.*?<\/table>)/gs);
    const cleanedParts = parts.map(part => {
      if (part.startsWith('<table')) {
        return part;
      }
      return part
        .replace(/\u00A0/g, ' ')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n[ \t]+/g, '\n')
        .trim();
    });
    
    return cleanedParts.join('\n');
  };

  const updateWordCount = () => {
    if (!editorRef.current) return;

    // Read directly from the live DOM. Do not serialize/rebuild the
    // multi-page document on every keystroke.
    const text = editorRef.current.innerText || '';
    const words = text.split(/\s+/).filter(Boolean);

    setWordCount(words.length);
    setCharCount(text.length);
  };

  const saveCaretOffset = (root) => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || !root) return null;
    const range = selection.getRangeAt(0);
    if (!root.contains(range.startContainer)) return null;

    const preRange = range.cloneRange();
    preRange.selectNodeContents(root);
    preRange.setEnd(range.startContainer, range.startOffset);

    const fragment = preRange.cloneContents();
    fragment.querySelectorAll?.('.document-meta').forEach((el) => el.remove());
    return fragment.textContent.length;
  };

  const restoreCaretOffset = (root, offset) => {
    if (offset === null || offset === undefined || !root) return;
    const range = document.createRange();
    const selection = window.getSelection();
    let charIndex = 0;
    let found = false;

    const walk = (node) => {
      if (found) return;
      if (node.nodeType === Node.ELEMENT_NODE && node.classList?.contains('document-meta')) {
        return;
      }
      if (node.nodeType === Node.TEXT_NODE) {
        const nextCharIndex = charIndex + node.length;
        if (offset <= nextCharIndex) {
          range.setStart(node, Math.max(0, offset - charIndex));
          range.collapse(true);
          found = true;
        }
        charIndex = nextCharIndex;
      } else {
        for (const child of node.childNodes) {
          walk(child);
          if (found) return;
        }
      }
    };

    walk(root);
    if (found && selection) {
      selection.removeAllRanges();
      selection.addRange(range);
    }
  };

  const getColorForUser = (userId) => {
    const colors = ['#6c4cf4', '#2563eb', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6'];
    let hash = 0;
    for (let i = 0; i < userId?.length || 0; i++) {
      hash = userId.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  const formatDate = (date) => {
    if (!date) return 'Today';
    const d = new Date(date);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    if (isToday) {
      return `Today at ${d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
    }
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  const getReadingTime = () => {
    return `${Math.ceil(wordCount / 200)} min read`;
  };

  // ─── History Management ────────────────────────────────────────────
  const pushToHistory = (newContent) => {
    if (isUndoRedo) return;
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newContent);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      setIsUndoRedo(true);
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      const newContent = history[newIndex];
      setContent(newContent);
      contentRef.current = newContent;
      if (editorRef.current) {
        setPagedEditorContent(newContent);
        editorRef.current.focus();
      }
      updateWordCount();
      setIsUndoRedo(false);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      setIsUndoRedo(true);
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      const newContent = history[newIndex];
      setContent(newContent);
      contentRef.current = newContent;
      if (editorRef.current) {
        setPagedEditorContent(newContent);
        editorRef.current.focus();
      }
      updateWordCount();
      setIsUndoRedo(false);
    }
  };

  // ─── Document Loading ─────────────────────────────────────────────
  const renderContentToHtml = (rawContent) => {
    if (!rawContent) return '';

    rawContent = normalizeStoredEditorContent(rawContent);

    const hasBlockMarkup = /<(div|p|h[1-6]|ul|ol|li|blockquote|pre|hr)[\s>]/i.test(rawContent);

    const linesToDivs = (text) => {
      const lines = text.split('\n');
      return lines.map((line) => {
        const trimmed = line.trim();
        return trimmed ? `<div>${trimmed}</div>` : '<div><br></div>';
      }).join('');
    };

    if (!rawContent.includes('<table')) {
      return hasBlockMarkup ? rawContent : linesToDivs(rawContent);
    }

    const parts = rawContent.split(/(<table[^>]*>.*?<\/table>)/gs);
    return parts
      .map((part) => {
        if (part.startsWith('<table')) return part;
        return /<(div|p|h[1-6]|ul|ol|li|blockquote|pre|hr)[\s>]/i.test(part)
          ? part
          : linesToDivs(part);
      })
      .join('');
  };

  // ─── Multi-page document helpers ───────────────────────────────────
  // ─── Multi-page document helpers ───────────────────────────────────
const serializeEditorContent = () => {
  const root = editorRef.current;
  if (!root) return content || '';

  // The visual page wrappers are UI-only. Never send them through
  // Socket.IO or save them to MySQL.
  const pages = Array.from(root.children).filter(
    (child) => child.classList?.contains('document-page')
  );

  if (!pages.length) {
    return root.innerHTML || '';
  }

  const temp = document.createElement('div');

  pages.forEach((page) => {
    const pageContent = page.querySelector(':scope > .document-page-content');
    if (!pageContent) return;

    Array.from(pageContent.childNodes).forEach((node) => {
      if (
        node.nodeType === Node.ELEMENT_NODE &&
        node.classList?.contains('document-meta')
      ) {
        return;
      }
      temp.appendChild(node.cloneNode(true));
    });
  });

  return temp.innerHTML || '';
};

// Documents created by the previous build may already contain the
// visual page wrappers. Strip them once before rendering new pages.
const normalizeStoredEditorContent = (rawContent) => {
  if (!rawContent) return '';

  const probe = document.createElement('div');
  probe.innerHTML = rawContent;

  const storedPages = Array.from(
    probe.querySelectorAll(':scope > .document-page')
  );

  if (!storedPages.length) {
    return rawContent;
  }

  const normalized = document.createElement('div');

  storedPages.forEach((page) => {
    const pageContent = page.querySelector(':scope > .document-page-content');
    if (!pageContent) return;

    Array.from(pageContent.childNodes).forEach((node) => {
      if (
        node.nodeType === Node.ELEMENT_NODE &&
        node.classList?.contains('document-meta')
      ) {
        return;
      }
      normalized.appendChild(node.cloneNode(true));
    });
  });

  return normalized.innerHTML || '';
};

  const getDocumentMetaHtml = () => {
    return '';
  };

  const createPageElement = (includeMeta = false) => {
    const page = document.createElement('div');
    page.className = `document-page${includeMeta ? ' has-meta' : ''}`;
    page.style.backgroundColor = isDarkMode ? '#1a1a2e' : '#ffffff';

    if (includeMeta) {
      page.insertAdjacentHTML('beforeend', getDocumentMetaHtml());
    }

    const pageContent = document.createElement('div');
    pageContent.className = 'document-page-content';
    pageContent.style.width = '100%';
    pageContent.style.minHeight = '620px';
    page.appendChild(pageContent);
    return page;
  };

  const updatePageState = () => {
    if (!editorRef.current) return;
    const pages = editorRef.current.querySelectorAll(':scope > .document-page');
    setPageCount(Math.max(1, pages.length));

    const selection = window.getSelection();
    if (selection?.rangeCount) {
      let node = selection.anchorNode;
      if (node?.nodeType === Node.TEXT_NODE) node = node.parentElement;
      const page = node?.closest?.('.document-page');
      if (page) {
        const index = Array.from(pages).indexOf(page);
        if (index >= 0) setCurrentPage(index + 1);
      }
    }
  };

  const paginateEditor = useCallback(() => {
    const root = editorRef.current;
    if (!root || isPaginating.current) return;

    isPaginating.current = true;
    try {
      const allNodes = [];
      const existingPages = Array.from(root.children).filter(
        (child) => child.classList?.contains('document-page')
      );

      existingPages.forEach((page) => {
        const pageContent = page.querySelector('.document-page-content');
        if (!pageContent) return;
        Array.from(pageContent.childNodes).forEach((node) => allNodes.push(node));
      });

      if (!existingPages.length) {
        Array.from(root.childNodes).forEach((node) => allNodes.push(node));
      }

      const caretOffset = saveCaretOffset(root);

      root.innerHTML = '';
      let page = createPageElement(true);
      let pageContent = page.querySelector('.document-page-content');
      root.appendChild(page);

      let pagesCreated = 1;

      allNodes.forEach((node) => {
        if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) return;

        if (node.nodeType === Node.ELEMENT_NODE && node.matches('.manual-page-break')) {
          pageContent.appendChild(node);
          page = createPageElement(false);
          pageContent = page.querySelector('.document-page-content');
          root.appendChild(page);
          pagesCreated += 1;
          return;
        }

        pageContent.appendChild(node);

        if (pageContent.scrollHeight > pageContent.clientHeight + 2 && pageContent.childNodes.length > 1) {
          pageContent.removeChild(node);
          page = createPageElement(false);
          pageContent = page.querySelector('.document-page-content');
          root.appendChild(page);
          pageContent.appendChild(node);
          pagesCreated += 1;
        }
      });

      if (!pageContent.childNodes.length) {
        pageContent.innerHTML = '<div><br></div>';
      }

      setPageCount(pagesCreated);

      if (caretOffset !== null) {
        requestAnimationFrame(() => {
          restoreCaretOffset(root, Math.min(caretOffset, root.innerText.length));
          updatePageState();
        });
      } else {
        updatePageState();
      }
    } finally {
      isPaginating.current = false;
    }
  }, [content, docOwner, user?.username, lastSaved, isDarkMode]);

  const setPagedEditorContent = (rawContent, restoreOffset = null) => {
    if (!editorRef.current) return;
    const root = editorRef.current;
    const html = renderContentToHtml(rawContent);
    root.innerHTML = '';
    const firstPage = createPageElement(true);
    firstPage.querySelector('.document-page-content').innerHTML = html || '<div><br></div>';
    root.appendChild(firstPage);
    paginateEditor();
    if (restoreOffset !== null) {
      requestAnimationFrame(() => restoreCaretOffset(root, restoreOffset));
    }
    updatePageState();
  };

  const schedulePagination = () => {
    if (paginationTimeout.current) cancelAnimationFrame(paginationTimeout.current);
    paginationTimeout.current = requestAnimationFrame(() => {
      paginationTimeout.current = null;
      paginateEditor();
    });
  };

  const loadDocument = async () => {
  try {
    setLoading(true);
    setError('');
    
    const response = await getDocument(id);
    console.log('📄 Document response:', response);
    
    // ✅ Extract document data safely
    let docData = response.data;
    // If response.data is an object with a 'document' property, use that
    if (docData && docData.document) {
      docData = docData.document;
    }
    
    if (!docData) {
      throw new Error('Document not found');
    }
    
    const serverTitle = docData.title || 'Untitled Document';
    const serverContent = normalizeStoredEditorContent(docData.content || '');
    const ownerName = docData.owner_name || null;
    
    setDocOwner(ownerName);
    titleRef.current = serverTitle;
    contentRef.current = serverContent;
    
    setTitle(serverTitle);
    setContent(serverContent);
    setHistory([serverContent]);
    setHistoryIndex(0);
    
    setTimeout(() => {
      if (editorRef.current) {
        const displayContent = serverContent || '<div><br></div>';
        setPagedEditorContent(displayContent);
        isInitialLoad.current = false;
      }
    }, 100);
    
  } catch (error) {
    console.error('❌ Error loading document:', error);
    setError('Failed to load document');
    alert('Could not load document. It may not exist or you may not have permission to view it.');
    setTimeout(() => navigate('/documents'), 2000);
  } finally {
    setLoading(false);
  }
};


  // ─── Reliable Save / Auto-save ─────────────────────────────────────
  const titleSaveTimeout = useRef(null);
  const saveInFlight = useRef(false);
  const saveAgain = useRef(false);
  const editVersion = useRef(0);
  const savedVersion = useRef(0);
  const draftKey = `writewise-editor-draft-${id || 'new'}`;

  const writeLocalDraft = useCallback((draftContent, draftTitle) => {
    if (!isBrowser) return;
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({
          content: typeof draftContent === 'string' ? draftContent : '',
          title: draftTitle || 'Untitled Document',
          savedAt: Date.now()
        })
      );
    } catch {}
  }, [draftKey]);

  const clearLocalDraft = useCallback(() => {
    if (!isBrowser) return;
    try {
      localStorage.removeItem(draftKey);
    } catch {}
  }, [draftKey]);

  const saveDocument = useCallback(async (
    newContent = contentRef.current,
    newTitle = titleRef.current
  ) => {
    const snapshotContent =
      typeof newContent === 'string' ? newContent : '';
    const snapshotTitle =
      (newTitle || 'Untitled Document').trim() || 'Untitled Document';
    const versionAtStart = editVersion.current;

    if (saveInFlight.current) {
      saveAgain.current = true;
      return;
    }

    saveInFlight.current = true;
    setSaving(true);
    setError('');

    try {
      if (isNewDocument) {
        const response = await createDocument({
          title: snapshotTitle,
          content: snapshotContent || '<div><br></div>'
        });

        const newId = response?.data?.id;
        if (!newId) throw new Error('Server did not return a document ID.');

        clearLocalDraft();
        savedVersion.current = versionAtStart;
        setLastSaved(new Date());
        navigate(`/editor/${newId}`, { replace: true });
        return;
      }

      await updateDocument(id, {
        title: snapshotTitle,
        content: snapshotContent || '<div><br></div>'
      });

      savedVersion.current = versionAtStart;

      if (editVersion.current === versionAtStart) {
        hasUnsavedChanges.current = false;
        clearLocalDraft();
      } else {
        hasUnsavedChanges.current = true;
      }

      setLastSaved(new Date());
    } catch (err) {
      console.error('❌ Save error:', err);
      writeLocalDraft(snapshotContent, snapshotTitle);
      hasUnsavedChanges.current = true;
      setError(
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        'Failed to save document'
      );
    } finally {
      saveInFlight.current = false;
      setSaving(false);

      if (
        saveAgain.current ||
        editVersion.current > savedVersion.current
      ) {
        saveAgain.current = false;
        if (saveTimeout.current) clearTimeout(saveTimeout.current);

        saveTimeout.current = setTimeout(() => {
          saveTimeout.current = null;
          saveDocument();
        }, 100);
      }
    }
  }, [
    clearLocalDraft,
    id,
    isNewDocument,
    navigate,
    writeLocalDraft
  ]);

  const scheduleSave = useCallback((
    newContent = contentRef.current,
    newTitle = titleRef.current,
    delay = 900
  ) => {
    hasUnsavedChanges.current = true;
    writeLocalDraft(newContent, newTitle);

    if (saveTimeout.current) clearTimeout(saveTimeout.current);

    saveTimeout.current = setTimeout(() => {
      saveTimeout.current = null;
      saveDocument(newContent, newTitle);
    }, delay);
  }, [saveDocument, writeLocalDraft]);

  const autoSave = useCallback((
    newContent = contentRef.current,
    newTitle = titleRef.current
  ) => {
    scheduleSave(
      typeof newContent === 'string' ? newContent : contentRef.current,
      typeof newTitle === 'string' ? newTitle : titleRef.current
    );
  }, [scheduleSave]);

  const saveDocumentNow = useCallback(async (force = true) => {
    const freshContent = editorRef.current
      ? serializeEditorContent()
      : contentRef.current;

    const snapshotContent =
      typeof freshContent === 'string' ? freshContent : '';
    const snapshotTitle =
      (titleRef.current || 'Untitled Document').trim() ||
      'Untitled Document';

    if (!force && editVersion.current <= savedVersion.current) return;

    if (saveTimeout.current) {
      clearTimeout(saveTimeout.current);
      saveTimeout.current = null;
    }

    await saveDocument(snapshotContent, snapshotTitle);
  }, [saveDocument]);

  const saveImmediately = (
    newContent = contentRef.current,
    newTitle = titleRef.current
  ) => {
    hasUnsavedChanges.current = true;
    editVersion.current += 1;

    if (saveTimeout.current) clearTimeout(saveTimeout.current);

    writeLocalDraft(newContent, newTitle);
    saveDocument(newContent, newTitle);
  };

  const handleSave = () => {
    saveDocumentNow(true);
  };

  // ─── Initialize / Load ──────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      if (!isNewDocument) {
        await loadDocument();
        if (cancelled) return;

        try {
          const rawDraft = localStorage.getItem(draftKey);

          if (rawDraft) {
            const draft = JSON.parse(rawDraft);

            if (
              draft &&
              typeof draft.content === 'string' &&
              draft.savedAt
            ) {
              const normalizedDraftContent = normalizeStoredEditorContent(draft.content);
              const serverContent = contentRef.current || '';
              const serverTitle = titleRef.current || 'Untitled Document';

              if (
                normalizedDraftContent !== serverContent ||
                (draft.title || 'Untitled Document') !== serverTitle
              ) {
                contentRef.current = normalizedDraftContent;
                titleRef.current = draft.title || serverTitle;
                setContent(normalizedDraftContent);
                setTitle(draft.title || serverTitle);

                requestAnimationFrame(() => {
                  if (!cancelled && editorRef.current) {
                    setPagedEditorContent(normalizedDraftContent);
                  }
                });

                editVersion.current += 1;
                scheduleSave(
                  normalizedDraftContent,
                  draft.title || serverTitle,
                  300
                );
              }
            }
          }
        } catch {}
      } else {
        setHistory(['']);
        setHistoryIndex(0);
        contentRef.current = '';
        titleRef.current = 'Untitled Document';
        setContent('');
        setTitle('Untitled Document');

        requestAnimationFrame(() => {
          if (!cancelled && editorRef.current) {
            setPagedEditorContent('');
          }
        });
      }
    };

    initialize();

    return () => {
      cancelled = true;
    };
  }, [id]);

  // ─── Socket.IO Collaboration ────────────────────────────────────────
  useEffect(() => {
    if (isNewDocument || !id) return undefined;

    const identity = getCurrentUserIdentity();
    const userId = identity?.userId ||
      `anonymous-${Math.random().toString(36).slice(2)}`;
    const username = identity?.username || 'Anonymous';

    if (!socket.connected) socket.connect();

    const joinDocument = () => {
      socket.emit('join-document', {
        documentId: id,
        userId,
        userName: username
      });
    };

    const handleConnect = () => {
      setIsConnected(true);
      ensureLocalCollaborator();
      joinDocument();
    };

    const handleDisconnect = () => setIsConnected(false);

    const ensureLocalCollaborator = () => {
      const localIdentity = getCurrentUserIdentity();
      if (!localIdentity) return;

      const localSocketId = socket.id || localIdentity.userId || 'local-user';

      setCollaborators((previous) => {
        if (previous.some((item) => item.socketId === localSocketId)) {
          return previous;
        }

        const name =
          localIdentity.username ||
          user?.username ||
          user?.name ||
          user?.email ||
          'Anonymous';

        const initials =
          name
            .split(/\s+/)
            .filter(Boolean)
            .map((part) => part[0])
            .join('')
            .slice(0, 2)
            .toUpperCase() || 'A';

        return [
          ...previous,
          {
            userId: localIdentity.userId || localSocketId,
            socketId: socket.id || null,
            username: name,
            color: getColorForUser(localIdentity.userId || localSocketId),
            initials,
            isCurrentUser: true
          }
        ];
      });
    };

    const handleCollaboratorsUpdated = (users) => {
      const list = Array.isArray(users)
        ? users
        : users && typeof users === 'object'
          ? Object.values(users)
          : [];

      const formatted = list
        .filter(Boolean)
        .map((item, index) => {
          const name =
            item.userName ||
            item.username ||
            item.name ||
            item.user_name ||
            'Anonymous';

          const socketId =
            item.socketId ||
            item.socket_id ||
            null;

          const userId =
            item.userId ||
            item.user_id ||
            item.id ||
            socketId ||
            `collaborator-${index}`;

          const initials =
            name
              .split(/\s+/)
              .filter(Boolean)
              .map((part) => part[0])
              .join('')
              .slice(0, 2)
              .toUpperCase() || 'A';

          return {
            userId,
            socketId,
            username: name,
            color:
              item.color ||
              getColorForUser(String(userId || socketId || index)),
            initials,
            isTyping: Boolean(item.isTyping),
            isCurrentUser:
              socketId === socket.id ||
              String(userId) === String(getCurrentUserIdentity()?.userId)
          };
        });

      // Keep the list stable and remove accidental duplicate socket entries.
      const unique = [];
      const seen = new Set();

      formatted.forEach((item) => {
        const key =
          item.socketId ||
          item.userId ||
          item.username;

        if (seen.has(key)) return;

        seen.add(key);
        unique.push(item);
      });

      setCollaborators(unique);

      // The local user must never disappear from the online list just
      // because the collaborators event arrived during Socket.IO reconnect.
      if (socket.connected && unique.length === 0) {
        ensureLocalCollaborator();
      }
    };

    const applyRemoteDocument = (data) => {
      if (!data) return;

      const remoteContent =
        typeof data.content === 'string' ? data.content : null;

      const remoteTitle =
        typeof data.title === 'string' ? data.title : null;

      const remoteSocketId = data.socketId || null;

      if (remoteSocketId === socket.id) return;

      if (remoteTitle !== null && remoteTitle !== titleRef.current) {
        const safeTitle = remoteTitle.trim() || 'Untitled Document';
        titleRef.current = safeTitle;
        setTitle(safeTitle);
      }

      if (
        remoteContent === null ||
        remoteContent === contentRef.current
      ) return;

      if (isLocalTyping.current) {
        pendingRemoteContent.current = remoteContent;
        return;
      }

      const currentEditorContent = editorRef.current
        ? serializeEditorContent()
        : contentRef.current;

      if (currentEditorContent === remoteContent) {
        contentRef.current = remoteContent;
        return;
      }

      const caretOffset = editorRef.current
        ? saveCaretOffset(editorRef.current)
        : null;

      isRemoteUpdate.current = true;
      contentRef.current = remoteContent;
      setContent(remoteContent);

      if (editorRef.current) {
        setPagedEditorContent(remoteContent, caretOffset);
      }

      updateWordCount();

      requestAnimationFrame(() => {
        isRemoteUpdate.current = false;
      });
    };

    const handleDocumentState = (data) => {
      if (!data) return;

      if (
        typeof data.title === 'string' &&
        data.title.trim() &&
        data.title !== titleRef.current
      ) {
        const safeTitle = data.title.trim();
        titleRef.current = safeTitle;
        setTitle(safeTitle);
      }

      if (
        typeof data.content === 'string' &&
        data.content !== contentRef.current &&
        !hasUnsavedChanges.current
      ) {
        isRemoteUpdate.current = true;
        contentRef.current = data.content;
        setContent(data.content);

        if (editorRef.current) {
          setPagedEditorContent(data.content);
        }

        updateWordCount();

        requestAnimationFrame(() => {
          isRemoteUpdate.current = false;
        });
      }
    };

    const handleRemoteCursor = (data) => {
      if (!data) return;

      const remoteSocketId = data.socketId || data.userId;
      if (!remoteSocketId || remoteSocketId === socket.id) return;

      const position =
        data.position !== undefined
          ? Number(data.position) || 0
          : data.offset !== undefined
            ? Number(data.offset) || 0
            : data.index !== undefined
              ? Number(data.index) || 0
              : 0;

      setRemoteCursors(previous => ({
        ...previous,
        [remoteSocketId]: {
          userId: data.userId || remoteSocketId,
          username:
            data.userName ||
            data.username ||
            'Anonymous',
          color:
            data.color ||
            getColorForUser(remoteSocketId),
          offset: position,
          position
        }
      }));
    };

    const handleCursorLeft = (data) => {
      const remoteSocketId = data?.socketId;
      if (!remoteSocketId) return;

      setRemoteCursors(previous => {
        const next = { ...previous };
        delete next[remoteSocketId];
        return next;
      });
    };

    const handleUserTyping = (data) => {
      if (!data) return;

      const remoteSocketId = data.socketId || data.userId;
      if (!remoteSocketId || remoteSocketId === socket.id) return;

      const isTyping =
        typeof data.isTyping === 'boolean'
          ? data.isTyping
          : typeof data.typing === 'boolean'
            ? data.typing
            : false;

      setTypingUsers(previous => {
        const next = { ...previous };

        if (!isTyping) {
          delete next[remoteSocketId];
        } else {
          next[remoteSocketId] = {
            userId: remoteSocketId,
            username:
              data.userName ||
              data.username ||
              'Anonymous',
            color:
              data.color ||
              getColorForUser(remoteSocketId)
          };
        }

        return next;
      });
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('collaborators-updated', handleCollaboratorsUpdated);
    socket.on('receive-document-change', applyRemoteDocument);
    socket.on('document-state', handleDocumentState);
    socket.on('receive-cursor', handleRemoteCursor);
    socket.on('cursor-left', handleCursorLeft);
    socket.on('user-typing', handleUserTyping);

    if (socket.connected) {
      setIsConnected(true);
      ensureLocalCollaborator();
      joinDocument();
    }

    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }

      if (cursorEmitTimeout.current) {
        clearTimeout(cursorEmitTimeout.current);
        cursorEmitTimeout.current = null;
      }

      if (emitTimeout.current) {
        clearTimeout(emitTimeout.current);
        emitTimeout.current = null;
      }

      socket.emit('typing-stop', {
        documentId: id,
        isTyping: false
      });

      socket.emit('leave-document', {
        documentId: id,
        userId,
        userName: username
      });

      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('collaborators-updated', handleCollaboratorsUpdated);
      socket.off('receive-document-change', applyRemoteDocument);
      socket.off('document-state', handleDocumentState);
      socket.off('receive-cursor', handleRemoteCursor);
      socket.off('cursor-left', handleCursorLeft);
      socket.off('user-typing', handleUserTyping);

      setRemoteCursors({});
      setTypingUsers({});
      setIsConnected(false);
    };
  }, [id, isNewDocument, user?.id]);

  // ─── Cursor broadcast ───────────────────────────────────────────────
  const handleCursorActivity = useCallback(() => {
    if (!editorRef.current) return;

    updatePageState();

    if (isNewDocument || !id || !socket.connected) return;

    const identity = getCurrentUserIdentity();
    if (!identity) return;

    const offset = saveCaretOffset(editorRef.current);
    if (offset === null) return;

    if (cursorEmitTimeout.current) {
      clearTimeout(cursorEmitTimeout.current);
    }

    cursorEmitTimeout.current = setTimeout(() => {
      socket.emit('cursor-move', {
        documentId: id,
        userId: identity.userId,
        userName: identity.username,
        username: identity.username,
        color: getColorForUser(identity.userId),
        position: offset,
        offset
      });

      cursorEmitTimeout.current = null;
    }, 60);
  }, [id, isNewDocument, user]);

  // ─── Editor input ───────────────────────────────────────────────────
  const handleEditorInput = useCallback((event) => {
    if (isPaginating.current || isRemoteUpdate.current) return;

    const editor = event.currentTarget;
    if (!editor) return;

    const newContent = serializeEditorContent();

    contentRef.current = newContent;
    hasUnsavedChanges.current = true;
    editVersion.current += 1;

    if (contentStateTimeoutRef.current) {
      clearTimeout(contentStateTimeoutRef.current);
    }

    contentStateTimeoutRef.current = setTimeout(() => {
      setContent(contentRef.current);
      contentStateTimeoutRef.current = null;
    }, 120);

    updateWordCount();

    if (historyTimeoutRef.current) {
      clearTimeout(historyTimeoutRef.current);
    }

    historyTimeoutRef.current = setTimeout(() => {
      pushToHistory(contentRef.current);
      historyTimeoutRef.current = null;
    }, 400);

    scheduleSave(newContent, titleRef.current);

    if (!isNewDocument && id && socket.connected) {
      const identity = getCurrentUserIdentity();

      if (emitTimeout.current) clearTimeout(emitTimeout.current);

      emitTimeout.current = setTimeout(() => {
        socket.emit('document-change', {
          documentId: id,
          content: contentRef.current,
          title: titleRef.current,
          userId: identity?.userId || null
        });

        emitTimeout.current = null;
      }, 80);

      isLocalTyping.current = true;

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      socket.emit('typing-start', {
        documentId: id,
        userId: identity?.userId || null,
        userName: identity?.username || 'Anonymous',
        color: getColorForUser(identity?.userId || '')
      });

      typingTimeoutRef.current = setTimeout(() => {
        isLocalTyping.current = false;

        socket.emit('typing-stop', {
          documentId: id,
          userId: identity?.userId || null,
          isTyping: false
        });

        typingTimeoutRef.current = null;

        if (pendingRemoteContent.current !== null) {
          const queued = pendingRemoteContent.current;
          pendingRemoteContent.current = null;

          if (queued !== contentRef.current) {
            isRemoteUpdate.current = true;
            contentRef.current = queued;
            setContent(queued);

            if (editorRef.current) {
              setPagedEditorContent(queued);
            }

            updateWordCount();

            requestAnimationFrame(() => {
              isRemoteUpdate.current = false;
            });
          }
        }
      }, 1200);
    }

    handleCursorActivity();
  }, [
    handleCursorActivity,
    id,
    isNewDocument,
    scheduleSave
  ]);

  const handleEditorBlur = useCallback(() => {
    isLocalTyping.current = false;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    if (!isNewDocument && id && socket.connected) {
      socket.emit('typing-stop', {
        documentId: id,
        isTyping: false
      });
    }

    if (hasUnsavedChanges.current) {
      saveDocumentNow(true);
    }
  }, [id, isNewDocument, saveDocumentNow]);

  const handlePaste = useCallback((e) => {
    e.preventDefault();

    const text = e.clipboardData?.getData('text/plain') || '';
    document.execCommand('insertText', false, text);

    requestAnimationFrame(() => handleCursorActivity());
  }, [handleCursorActivity]);

  // ─── Enter / keyboard handling ──────────────────────────────────────
  const handleKeyDown = (e) => {
    // Let contentEditable handle Enter naturally.
    if (e.key === 'Enter') return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      handleSave();
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      applyFormatting('bold');
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      applyFormatting('italic');
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'u') {
      e.preventDefault();
      applyFormatting('underline');
    }
  };

  // ─── Title handling ─────────────────────────────────────────────────
  const handleTitleChange = (e) => {
    const newTitle = e.target.value;

    setTitle(newTitle);
    titleRef.current = newTitle;
    hasUnsavedChanges.current = true;
    editVersion.current += 1;

    writeLocalDraft(contentRef.current, newTitle);

    if (titleSaveTimeout.current) {
      clearTimeout(titleSaveTimeout.current);
    }

    titleSaveTimeout.current = setTimeout(() => {
      titleSaveTimeout.current = null;

      scheduleSave(contentRef.current, titleRef.current);

      if (!isNewDocument && id && socket.connected) {
        socket.emit('document-title-change', {
          documentId: id,
          title: titleRef.current || 'Untitled Document'
        });
      }
    }, 180);
  };

  const handleTitleClick = () => {
    setIsTitleEditing(true);

    setTimeout(() => {
      if (titleInputRef.current) {
        titleInputRef.current.focus();
        titleInputRef.current.select();
      }
    }, 0);
  };

  const handleTitleBlur = () => {
    const safeTitle =
      titleRef.current.trim() || 'Untitled Document';

    setTitle(safeTitle);
    titleRef.current = safeTitle;
    setIsTitleEditing(false);

    hasUnsavedChanges.current = true;
    editVersion.current += 1;

    if (titleSaveTimeout.current) {
      clearTimeout(titleSaveTimeout.current);
      titleSaveTimeout.current = null;
    }

    scheduleSave(contentRef.current, safeTitle, 100);

    if (!isNewDocument && id && socket.connected) {
      socket.emit('document-title-change', {
        documentId: id,
        title: safeTitle
      });
    }
  };

  // ─── Cleanup / refresh safety ───────────────────────────────────────
  useEffect(() => {
    return () => {
      if (saveTimeout.current) clearTimeout(saveTimeout.current);
      if (titleSaveTimeout.current) clearTimeout(titleSaveTimeout.current);
      if (emitTimeout.current) clearTimeout(emitTimeout.current);
      if (cursorEmitTimeout.current) clearTimeout(cursorEmitTimeout.current);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (contentStateTimeoutRef.current) clearTimeout(contentStateTimeoutRef.current);
      if (historyTimeoutRef.current) clearTimeout(historyTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isBrowser) return undefined;

    const handleBeforeUnload = () => {
      if (!hasUnsavedChanges.current) return;

      const latestContent = editorRef.current
        ? serializeEditorContent()
        : contentRef.current;

      writeLocalDraft(latestContent, titleRef.current);
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [writeLocalDraft]);

  // ─── Formatting Functions ──────────────────────────────────────────
  const applyFormatting = (command, value = null) => {
    if (!editorRef.current) return;

    editorRef.current.focus();

    if (command === 'fontSize') {
      const sizeMap = {
        '8': '1', '10': '1', '12': '2', '14': '2',
        '16': '3', '18': '3', '20': '4', '22': '4',
        '24': '5', '28': '5', '32': '6', '36': '6',
        '48': '7', '64': '7'
      };

      document.execCommand(
        'fontSize',
        false,
        sizeMap[value] || '3'
      );
    } else {
      document.execCommand(command, false, value);
    }

    const newContent = serializeEditorContent();
    contentRef.current = newContent;
    setContent(newContent);
    editVersion.current += 1;
    hasUnsavedChanges.current = true;
    updateWordCount();
    scheduleSave(newContent, titleRef.current);
  };

  const applyAlignment = (alignment) => {
    const command =
      'justify' +
      alignment.charAt(0).toUpperCase() +
      alignment.slice(1);

    applyFormatting(command);
    setTextAlign(alignment);
  };

  const applyList = (type) => {
    applyFormatting(
      type === 'bullet'
        ? 'insertUnorderedList'
        : 'insertOrderedList'
    );
  };

  const applyChecklist = () => {
    const selection = window.getSelection();

    if (selection.toString()) {
      const items = selection.toString().split('\n');
      const checklist = items.map(item => `☐ ${item}`).join('\n');

      document.execCommand('insertText', false, checklist);

      const newContent = serializeEditorContent();
      contentRef.current = newContent;
      setContent(newContent);
      editVersion.current += 1;
      hasUnsavedChanges.current = true;
      updateWordCount();
      scheduleSave(newContent, titleRef.current);
    }
  };

  const handleFontChange = (font) => {
    setFontFamily(font);
    applyFormatting('fontName', font);
  };

  const handleFontSizeChange = (size) => {
    setFontSize(size);

    if (!editorRef.current) return;

    editorRef.current.focus();

    const sizeMap = {
      '8': '1', '10': '1', '12': '2', '14': '2',
      '16': '3', '18': '3', '20': '4', '22': '4',
      '24': '5', '28': '5', '32': '6', '36': '6',
      '48': '7', '64': '7'
    };

    document.execCommand(
      'fontSize',
      false,
      sizeMap[size] || '3'
    );

    const selection = window.getSelection();

    if (selection && selection.rangeCount > 0) {
      try {
        const range = selection.getRangeAt(0);
        let container = range.commonAncestorContainer;

        if (container.nodeType === Node.TEXT_NODE) {
          container = container.parentElement;
        }

        if (container && container.tagName !== 'FONT' && container.style) {
          container.style.fontSize = `${size}px`;
        }
      } catch {}
    }

    const newContent = serializeEditorContent();
    contentRef.current = newContent;
    setContent(newContent);
    editVersion.current += 1;
    hasUnsavedChanges.current = true;
    updateWordCount();
    scheduleSave(newContent, titleRef.current);
  };

  const handleLineHeightChange = (height) => {
    setLineHeight(height);

    if (editorRef.current) {
      editorRef.current.style.lineHeight = height;
    }
  };

  const handleTextColor = (color) => {
    setTextColor(color);
    applyFormatting('foreColor', color);
  };

  const handleHighlightColor = (color) => {
    setHighlightColor(color);
    applyFormatting('hiliteColor', color);
  };

  const clearFormatting = () => {
    applyFormatting('removeFormat');
    setTextColor('#16172b');
    setHighlightColor('transparent');
  };

  const handleIndent = () => applyFormatting('indent');
  const handleOutdent = () => applyFormatting('outdent');

  // ─── Insert Image ────────────────────────────────────────────────
  // This is the only new editor feature added.
  const handleInsertImage = useCallback(() => {
    const editor = editorRef.current;
    if (!editor || !imageInputRef.current) return;

    // Save the current caret/selection before the browser opens
    // the file picker. Opening the picker can otherwise lose focus.
    const selection = window.getSelection();

    if (
      selection &&
      selection.rangeCount > 0 &&
      editor.contains(selection.anchorNode) &&
      editor.contains(selection.focusNode)
    ) {
      imageSelectionRef.current =
        selection.getRangeAt(0).cloneRange();
    } else {
      imageSelectionRef.current = null;
    }

    imageInputRef.current.value = "";
    imageInputRef.current.click();
  }, []);

  const handleImageSelected = useCallback(
    (event) => {
      const file = event.target.files?.[0];

      if (!file || !file.type.startsWith("image/")) {
        return;
      }

      const reader = new FileReader();

      reader.onload = () => {
        const src = reader.result;
        const editor = editorRef.current;

        if (
          typeof src !== "string" ||
          !editor
        ) {
          return;
        }

        editor.focus();

        const selection = window.getSelection();

        // Restore the exact position where the user clicked
        // the Image button.
        if (imageSelectionRef.current) {
          try {
            selection.removeAllRanges();
            selection.addRange(
              imageSelectionRef.current
            );
          } catch {
            // If restoration fails, insert at the current caret.
          }
        }

        const range =
          selection && selection.rangeCount > 0
            ? selection.getRangeAt(0)
            : null;

        const image =
          document.createElement("img");

        image.src = src;
        image.alt = file.name;
        image.style.maxWidth = "100%";
        image.style.height = "auto";
        image.style.display = "block";
        image.style.margin = "12px 0";

        if (range && editor.contains(range.commonAncestorContainer)) {
          range.deleteContents();
          range.insertNode(image);

          // Put the caret immediately after the inserted image.
          const newRange =
            document.createRange();

          newRange.setStartAfter(image);
          newRange.collapse(true);

          selection.removeAllRanges();
          selection.addRange(newRange);
        } else {
          editor.appendChild(image);
        }

        const newContent =
          serializeEditorContent();

        contentRef.current = newContent;
        setContent(newContent);
        updateWordCount();
        saveImmediately(newContent);

        handleCursorActivity();
      };

      reader.readAsDataURL(file);
    },
    [
      handleCursorActivity,
      saveImmediately,
      updateWordCount,
    ]
  );

  // ─── Insert Functions ─────────────────────────────────────────────
  const insertHeading = (level) => {
    const selection = window.getSelection();
    if (!selection.rangeCount) return;
    const text = selection.toString() || `Heading ${level}`;
    const heading = `<h${level}>${text}</h${level}>`;
    document.execCommand('insertHTML', false, heading);
    const newContent = serializeEditorContent();
    setContent(newContent);
    contentRef.current = newContent;
    updateWordCount();
    saveImmediately(newContent);
  };

  const insertHorizontalLine = () => {
    document.execCommand('insertHTML', false, '<hr>');
    const newContent = serializeEditorContent();
    setContent(newContent);
    contentRef.current = newContent;
    updateWordCount();
    saveImmediately(newContent);
  };

  const insertTable = () => {
    const cols = parseInt(prompt('Number of columns:', '3') || '3');
    const rows = parseInt(prompt('Number of rows:', '3') || '3');
    if (cols && rows) {
      const width = Math.floor(100 / cols);
      let table = `<table border="1" cellpadding="8" cellspacing="0" style="width:100%;border-collapse:collapse;table-layout:fixed;">`;
      for (let i = 0; i < rows; i++) {
        table += '<tr>';
        for (let j = 0; j < cols; j++) {
          table += `<td style="width:${width}%;min-width:60px;padding:8px;">&nbsp;</td>`;
        }
        table += '</tr>';
      }
      table += '</table><br>';
      document.execCommand('insertHTML', false, table);

      const newContent = serializeEditorContent();
      setContent(newContent);
      contentRef.current = newContent;
      updateWordCount();
      saveImmediately(newContent);
    }
  };

  const insertLink = () => {
    const url = prompt('Enter URL:', 'https://');
    const text = window.getSelection()?.toString() || 'Link';
    if (url) {
      document.execCommand('insertHTML', false, `<a href="${url}" target="_blank">${text}</a>`);
      const newContent = serializeEditorContent();
      setContent(newContent);
      contentRef.current = newContent;
      updateWordCount();
      saveImmediately(newContent);
    }
  };

  const insertDateTime = () => {
    const now = new Date();
    const dateTime = now.toLocaleString();
    document.execCommand('insertText', false, dateTime);
    const newContent = serializeEditorContent();
    setContent(newContent);
    contentRef.current = newContent;
    updateWordCount();
    autoSave(newContent);
  };

  const insertCodeBlock = () => {
    const selection = window.getSelection();
    const text = selection.toString() || '// Your code here';
    const code = `<pre><code>${text}</code></pre>`;
    document.execCommand('insertHTML', false, code);
    const newContent = serializeEditorContent();
    setContent(newContent);
    contentRef.current = newContent;
    updateWordCount();
    saveImmediately(newContent);
  };

  const insertQuote = () => {
    const selection = window.getSelection();
    const text = selection.toString() || 'Your quote here';
    const quote = `<blockquote>${text}</blockquote>`;
    document.execCommand('insertHTML', false, quote);
    const newContent = serializeEditorContent();
    setContent(newContent);
    contentRef.current = newContent;
    updateWordCount();
    saveImmediately(newContent);
  };

  const insertEmoji = () => {
    const emojis = ['😊', '😂', '❤️', '👍', '🔥', '✨', '🌟', '💡', '🎯', '📝', '✍️', '📚'];
    const emoji = prompt('Select an emoji (copy paste):\n' + emojis.join(' '), '😊');
    if (emoji) {
      document.execCommand('insertText', false, emoji);
      const newContent = serializeEditorContent();
      setContent(newContent);
      contentRef.current = newContent;
      updateWordCount();
      autoSave(newContent);
    }
  };

  // ─── Page Break ────────────────────────────────────────────────────
  const insertPageBreak = () => {
    if (!editorRef.current) return;
    editorRef.current.focus();

    const selection = window.getSelection();
    if (!selection || !selection.rangeCount || !editorRef.current.contains(selection.anchorNode)) {
      return;
    }

    const range = selection.getRangeAt(0);
    let pageContent = selection.anchorNode?.parentElement?.closest?.('.document-page-content');
    if (!pageContent) {
      pageContent = editorRef.current.querySelector('.document-page-content:last-of-type');
    }
    if (!pageContent) return;

    const breakMarker = document.createElement('div');
    breakMarker.className = 'manual-page-break';
    breakMarker.setAttribute('data-page-break', 'true');
    breakMarker.innerHTML = '<span>Page Break</span>';

    const splitRange = range.cloneRange();
    splitRange.selectNodeContents(pageContent);
    splitRange.setStart(range.startContainer, range.startOffset);

    const afterFragment = splitRange.cloneContents();
    splitRange.deleteContents();
    pageContent.appendChild(breakMarker);

    const nextPage = createPageElement(false);
    const nextContent = nextPage.querySelector('.document-page-content');
    nextContent.appendChild(afterFragment);
    editorRef.current.insertBefore(nextPage, pageContent.closest('.document-page').nextSibling);

    setContent(serializeEditorContent());
    contentRef.current = serializeEditorContent();
    updateWordCount();
    autoSave(serializeEditorContent());

    requestAnimationFrame(() => {
      nextContent.focus?.();
      const caret = document.createRange();
      caret.selectNodeContents(nextContent);
      caret.collapse(true);
      selection.removeAllRanges();
      selection.addRange(caret);
      updatePageState();
    });
  };

  // ─── AI Functions ──────────────────────────────────────────────────
  const handleAIAction = async (action) => {
    const selection = window.getSelection();
    const selectedText = selection?.toString()?.trim() || '';
    const textToProcess = selectedText || content;
    
    if (!textToProcess || textToProcess.trim().length === 0) {
      alert('Please select some text or ensure your document has content.');
      return;
    }

    setSaving(true);
    
    try {
      let result;
      let actionName = '';
      
      switch(action) {
        case 'grammar':
          actionName = 'Grammar Check';
          result = await checkGrammar(textToProcess);
          break;
        case 'improve':
          actionName = 'Improve Writing';
          result = await improveWriting(textToProcess, 'professional');
          break;
        case 'summarize':
          actionName = 'Summarize';
          result = await summarizeText(textToProcess, 'medium');
          break;
        case 'shorter':
          actionName = 'Make Shorter';
          result = await makeShorter(textToProcess);
          break;
        case 'expand':
          actionName = 'Expand Text';
          result = await improveWriting(textToProcess, 'detailed');
          break;
        case 'rewrite':
          actionName = 'Rewrite';
          result = await improveWriting(textToProcess, 'creative');
          break;
        case 'tone':
          actionName = 'Change Tone';
          result = await improveWriting(textToProcess, 'conversational');
          break;
        case 'explain':
          actionName = 'Explain Selection';
          result = await aiChat('Explain this text in simple terms: ' + textToProcess, textToProcess);
          break;
        default:
          setSaving(false);
          return;
      }

      let replacementText = '';
      let isHtmlContent = false;

      if (result.response) {
        alert(`🤖 AI Response:\n\n${result.response}`);
        setSaving(false);
        return;
      }

      if (result.errors && result.errors.length > 0) {
        let fixedText = textToProcess;
        result.errors.forEach(error => {
          if (error.original && error.suggestion) {
            fixedText = fixedText.replace(error.original, error.suggestion);
          }
        });
        replacementText = fixedText;
        alert(`✅ Grammar check complete!\nFound ${result.errors.length} issues.\n\n${result.summary || ''}`);
      } else if (result.improved) {
        replacementText = result.improved;
        isHtmlContent = replacementText.includes('<') && replacementText.includes('>');
      } else if (result.summary) {
        replacementText = result.summary;
        if (result.keyPoints && result.keyPoints.length > 0) {
          alert(`📄 Summary created!\n\nKey points:\n• ${result.keyPoints.join('\n• ')}`);
        }
      } else if (result.shortened) {
        replacementText = result.shortened;
        if (result.wordCountReduction) {
          alert(`📏 Text shortened!\nReduced by ${result.wordCountReduction}`);
        }
      } else if (typeof result === 'string') {
        replacementText = result;
      } else if (result.data) {
        replacementText = result.data.improved || result.data.summary || result.data.shortened || JSON.stringify(result.data);
      }

      if (replacementText && replacementText !== textToProcess) {
        let newContent = content;
        
        if (selectedText) {
          if (isHtmlContent) {
            document.execCommand('insertHTML', false, replacementText);
          } else {
            document.execCommand('insertText', false, replacementText);
          }
          const updatedContent = serializeEditorContent() || content;
          newContent = updatedContent;
        } else {
          if (isHtmlContent) {
            newContent = replacementText;
          } else {
            const lines = replacementText.split('\n');
            const html = lines.map(line => {
              const trimmed = line.trim();
              if (trimmed) {
                return `<div>${trimmed}</div>`;
              }
              return '<div><br></div>';
            }).join('');
            newContent = html;
          }
        }

        if (newContent !== content) {
          const finalContent = newContent;
          setContent(finalContent);
          contentRef.current = finalContent;
          
          if (editorRef.current) {
            if (isHtmlContent || newContent.includes('<')) {
              setPagedEditorContent(newContent);
            } else {
              const lines = newContent.split('\n');
              const html = lines.map(line => {
                const trimmed = line.trim();
                if (trimmed) {
                  return `<div>${trimmed}</div>`;
                }
                return '<div><br></div>';
              }).join('');
              setPagedEditorContent(html);
            }
          }
          
          updateWordCount();
          saveDocumentNow(true);
        }
      } else {
        alert(`✅ ${actionName} complete! No changes were needed.`);
      }

    } catch (error) {
      console.error(`❌ ${action} error:`, error);
      alert(`Failed to process ${action}. Please try again.\n\nError: ${error.message || 'Unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  // ─── Apply AI Suggestion ──────────────────────────────────────────
  const applyAISuggestion = (suggestion) => {
    if (!suggestion) {
      console.warn('⚠️ No suggestion provided');
      return;
    }
    
    console.log('📝 Applying suggestion:', suggestion);
    
    let newContent = content;
    let isHtmlContent = false;
    
    if (suggestion.original && suggestion.suggestion) {
      newContent = content.replace(suggestion.original, suggestion.suggestion);
    } else if (suggestion.improved) {
      newContent = suggestion.improved;
      isHtmlContent = newContent.includes('<') && newContent.includes('>');
    } else if (suggestion.shortened) {
      newContent = suggestion.shortened;
      isHtmlContent = newContent.includes('<') && newContent.includes('>');
    } else if (suggestion.summary) {
      newContent = suggestion.summary;
      isHtmlContent = newContent.includes('<') && newContent.includes('>');
    } else if (typeof suggestion === 'string') {
      newContent = suggestion;
      isHtmlContent = newContent.includes('<') && newContent.includes('>');
    }
    
    if (isHtmlContent && newContent !== content) {
      setPagedEditorContent(newContent);
      setContent(newContent);
      contentRef.current = newContent;
      updateWordCount();
      saveDocumentNow(true);
      return;
    }
    
    const cleanedContent = cleanEditorContent(newContent);
    
    if (cleanedContent && cleanedContent !== content) {
      const lines = cleanedContent.split('\n');
      const html = lines.map(line => {
        const trimmed = line.trim();
        if (trimmed) {
          return `<div>${trimmed}</div>`;
        }
        return '<div><br></div>';
      }).join('');
      setPagedEditorContent(html);
      setContent(cleanedContent);
      contentRef.current = cleanedContent;
      updateWordCount();
      saveDocumentNow(true);
    }
  };

  // ─── Menu Functions ───────────────────────────────────────────────
  const handleNewDocument = () => {
    navigate('/editor/new');
  };

  const handleRenameDocument = () => {
    setIsTitleEditing(true);
    setTimeout(() => {
      if (titleInputRef.current) {
        titleInputRef.current.focus();
        titleInputRef.current.select();
      }
    }, 100);
  };

  const handleDuplicate = async () => {
    try {
      const response = await createDocument({
        title: `${title} (Copy)`,
        content: content
      });
      navigate(`/editor/${response.data.id}`);
    } catch (error) {
      console.error('Error duplicating document:', error);
      setError('Failed to duplicate document');
    }
  };

  // ─── Export as PDF ──────────────────────────────────────────────────
  const handleExportPDF = async () => {
    try {
      setSaving(true);
      
      const content = editorRef.current;
      if (!content) {
        alert('No content to export');
        setSaving(false);
        return;
      }

      const tempDiv = document.createElement('div');
      tempDiv.style.position = 'absolute';
      tempDiv.style.left = '-9999px';
      tempDiv.style.top = '0';
      tempDiv.style.width = '794px';
      tempDiv.style.background = '#ffffff';
      tempDiv.style.padding = '40px 48px';
      tempDiv.style.fontFamily = 'Inter, Arial, sans-serif';
      tempDiv.style.fontSize = '14px';
      tempDiv.style.lineHeight = '1.8';
      tempDiv.style.color = '#16172b';
      
      const contentClone = content.cloneNode(true);
      const pages = contentClone.querySelectorAll('.document-page');
      if (pages.length > 0) {
        const pageContent = document.createElement('div');
        pages.forEach(page => {
          const pc = page.querySelector('.document-page-content');
          if (pc) {
            Array.from(pc.childNodes).forEach(node => {
              pageContent.appendChild(node.cloneNode(true));
            });
          }
        });
        tempDiv.appendChild(pageContent);
      } else {
        tempDiv.innerHTML = content.innerHTML;
      }
      
      document.body.appendChild(tempDiv);

      const canvas = await html2canvas(tempDiv, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        width: 794,
        height: tempDiv.scrollHeight
      });

      document.body.removeChild(tempDiv);

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

      let heightLeft = pdfHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
      heightLeft -= pdf.internal.pageSize.getHeight();

      while (heightLeft > 0) {
        position = heightLeft - pdfHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
        heightLeft -= pdf.internal.pageSize.getHeight();
      }

      pdf.save(`${title || 'Untitled'}.pdf`);
      setSaving(false);
    } catch (error) {
      console.error('PDF export error:', error);
      alert('Failed to export PDF. Please try again.');
      setSaving(false);
    }
  };

  // ─── Export as DOCX ──────────────────────────────────────────────────
  const handleExportDOCX = async () => {
    try {
      setSaving(true);
      
      const content = editorRef.current;
      if (!content) {
        alert('No content to export');
        setSaving(false);
        return;
      }

      const tempDiv = document.createElement('div');
      const pages = content.querySelectorAll('.document-page');
      if (pages.length > 0) {
        const pageContent = document.createElement('div');
        pages.forEach(page => {
          const pc = page.querySelector('.document-page-content');
          if (pc) {
            Array.from(pc.childNodes).forEach(node => {
              pageContent.appendChild(node.cloneNode(true));
            });
          }
        });
        tempDiv.appendChild(pageContent);
      } else {
        tempDiv.innerHTML = content.innerHTML;
      }

      const children = tempDiv.children;
      const docxParagraphs = [];

      for (let i = 0; i < children.length; i++) {
        const el = children[i];
        const tagName = el.tagName.toLowerCase();
        const text = el.textContent || '';

        if (!text.trim() && tagName !== 'table') continue;

        if (tagName === 'h1') {
          docxParagraphs.push(
            new Paragraph({
              text: text.trim(),
              heading: HeadingLevel.HEADING_1,
              spacing: { before: 200, after: 100 }
            })
          );
        } else if (tagName === 'h2') {
          docxParagraphs.push(
            new Paragraph({
              text: text.trim(),
              heading: HeadingLevel.HEADING_2,
              spacing: { before: 150, after: 80 }
            })
          );
        } else if (tagName === 'h3') {
          docxParagraphs.push(
            new Paragraph({
              text: text.trim(),
              heading: HeadingLevel.HEADING_3,
              spacing: { before: 120, after: 60 }
            })
          );
        } else if (tagName === 'table') {
          const rows = el.querySelectorAll('tr');
          const tableRows = [];
          rows.forEach(row => {
            const cells = row.querySelectorAll('td, th');
            const rowCells = [];
            cells.forEach(cell => {
              rowCells.push(
                new TableCell({
                  children: [
                    new Paragraph({
                      text: cell.textContent.trim(),
                      spacing: { before: 60, after: 60 }
                    })
                  ]
                })
              );
            });
            tableRows.push(new TableRow({ children: rowCells }));
          });
          
          docxParagraphs.push(
            new Table({
              rows: tableRows,
              width: { size: 100, type: 'percentage' },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 1 },
                bottom: { style: BorderStyle.SINGLE, size: 1 },
                left: { style: BorderStyle.SINGLE, size: 1 },
                right: { style: BorderStyle.SINGLE, size: 1 },
                insideHorizontal: { style: BorderStyle.SINGLE, size: 1 },
                insideVertical: { style: BorderStyle.SINGLE, size: 1 }
              }
            })
          );
          docxParagraphs.push(new Paragraph({ text: '' }));
        } else if (tagName === 'hr') {
          docxParagraphs.push(
            new Paragraph({
              text: '─'.repeat(50),
              spacing: { before: 100, after: 100 }
            })
          );
        } else if (tagName === 'ul' || tagName === 'ol') {
          const items = el.querySelectorAll('li');
          items.forEach((item, idx) => {
            const bullet = tagName === 'ol' ? `${idx + 1}. ` : '• ';
            docxParagraphs.push(
              new Paragraph({
                text: bullet + item.textContent.trim(),
                spacing: { before: 40, after: 40 },
                indent: { firstLine: 0, hanging: 360 }
              })
            );
          });
        } else if (tagName === 'blockquote') {
          docxParagraphs.push(
            new Paragraph({
              text: text.trim(),
              spacing: { before: 60, after: 60 },
              indent: { left: 720 },
              style: 'Quote'
            })
          );
        } else if (tagName === 'pre' || tagName === 'code') {
          docxParagraphs.push(
            new Paragraph({
              text: text.trim(),
              spacing: { before: 60, after: 60 },
              font: 'Courier New',
              size: 20
            })
          );
        } else {
          const trimmedText = text.trim();
          if (trimmedText) {
            const hasBold = el.querySelector('b, strong');
            const hasItalic = el.querySelector('i, em');
            
            let runs = [];
            if (hasBold || hasItalic) {
              const processNode = (node) => {
                if (node.nodeType === Node.TEXT_NODE) {
                  runs.push({ text: node.textContent, bold: false, italic: false });
                } else if (node.nodeType === Node.ELEMENT_NODE) {
                  const isBold = node.tagName === 'B' || node.tagName === 'STRONG';
                  const isItalic = node.tagName === 'I' || node.tagName === 'EM';
                  if (node.childNodes.length > 0) {
                    node.childNodes.forEach(child => {
                      if (child.nodeType === Node.TEXT_NODE) {
                        runs.push({ text: child.textContent, bold: isBold, italic: isItalic });
                      } else {
                        processNode(child);
                      }
                    });
                  } else {
                    runs.push({ text: node.textContent, bold: isBold, italic: isItalic });
                  }
                }
              };
              el.childNodes.forEach(processNode);
              
              const paragraph = new Paragraph({
                spacing: { before: 60, after: 60 },
                children: runs.map(run => 
                  new TextRun({
                    text: run.text,
                    bold: run.bold,
                    italics: run.italic
                  })
                )
              });
              docxParagraphs.push(paragraph);
            } else {
              docxParagraphs.push(
                new Paragraph({
                  text: trimmedText,
                  spacing: { before: 60, after: 60 }
                })
              );
            }
          }
        }
      }

      const doc = new Document({
        sections: [{
          properties: {
            page: {
              margin: {
                top: 1440,
                right: 1440,
                bottom: 1440,
                left: 1440
              }
            }
          },
          children: docxParagraphs.length > 0 ? docxParagraphs : [
            new Paragraph({ text: 'No content to export' })
          ]
        }]
      });

      const blob = await Packer.toBlob(doc);
      saveAs(blob, `${title || 'Untitled'}.docx`);
      setSaving(false);
    } catch (error) {
      console.error('DOCX export error:', error);
      alert('Failed to export DOCX. Please try again.');
      setSaving(false);
    }
  };

  const handleDownload = (format) => {
    if (format === 'pdf') {
      handleExportPDF();
      return;
    }
    if (format === 'docx') {
      handleExportDOCX();
      return;
    }
    
    const text = (() => { 
      const temp = document.createElement('div'); 
      temp.innerHTML = serializeEditorContent();
      return temp.innerText || content;
    })();
    let blob;
    let filename = `${title}`;

    switch(format) {
      case 'txt':
        blob = new Blob([text], { type: 'text/plain' });
        filename += '.txt';
        break;
      case 'md':
        blob = new Blob([text], { type: 'text/markdown' });
        filename += '.md';
        break;
      default:
        return;
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleMoveToTrash = async () => {
    if (isNewDocument) {
      navigate('/documents');
      return;
    }
    if (window.confirm(`Move "${title}" to trash?`)) {
      try {
        await deleteDocument(id);
        navigate('/documents');
      } catch (error) {
        console.error('Error moving to trash:', error);
        setError('Failed to move document to trash');
      }
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleShowDocumentDetails = () => {
    alert(
      `Document Details:\n\n` +
      `Title: ${title}\n` +
      `Created: ${lastSaved ? new Date(lastSaved).toLocaleString() : 'Just now'}\n` +
      `Last Modified: ${lastSaved ? new Date(lastSaved).toLocaleString() : 'Just now'}\n` +
      `Owner: ${docOwner || user?.username || 'You'}\n` +
      `Word Count: ${wordCount}\n` +
      `Character Count: ${charCount}`
    );
  };

  // ─── View Functions ───────────────────────────────────────────────
  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullScreen(true);
    } else {
      document.exitFullscreen();
      setIsFullScreen(false);
    }
  };

  const toggleWordCount = () => {
    setShowWordCount(!showWordCount);
  };

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const toggleAIPanel = () => {
    setIsAiOpen(!isAiOpen);
  };

  const toggleDarkMode = () => {
    const newDarkMode = !isDarkMode;
    setIsDarkMode(newDarkMode);
    
    const editorPage = document.querySelector('.editor-page');
    if (editorPage) {
      if (newDarkMode) {
        editorPage.classList.add('dark-mode');
      } else {
        editorPage.classList.remove('dark-mode');
      }
    }
    
    const editorMain = document.querySelector('.editor-main');
    if (editorMain) {
      editorMain.style.backgroundColor = newDarkMode ? '#0a0a0f' : '#ffffff';
    }
    
    const editorCanvas = document.querySelector('.editor-canvas');
    if (editorCanvas) {
      editorCanvas.style.backgroundColor = newDarkMode ? '#0a0a0f' : '#f8f9fb';
    }
    
    document.querySelectorAll('.document-page').forEach(page => {
      page.style.backgroundColor = newDarkMode ? '#1a1a2e' : '#ffffff';
      page.style.color = newDarkMode ? '#ffffff' : '#16172b';
      page.style.borderColor = newDarkMode ? '#2d2d44' : '#e5e7eb';
    });
    
    if (editorRef.current) {
      editorRef.current.style.backgroundColor = newDarkMode ? '#1a1a2e' : '#ffffff';
      editorRef.current.style.color = newDarkMode ? '#ffffff' : '#16172b';
    }
    
    document.querySelectorAll('.document-page-content').forEach(el => {
      el.style.backgroundColor = newDarkMode ? '#1a1a2e' : '#ffffff';
      el.style.color = newDarkMode ? '#ffffff' : '#16172b';
    });
    
    const topnav = document.querySelector('.editor-topnav');
    if (topnav) {
      topnav.style.backgroundColor = newDarkMode ? '#1a1a2e' : '#ffffff';
      topnav.style.borderColor = newDarkMode ? '#2d2d44' : '#ececf2';
    }
    
    const formatbar = document.querySelector('.editor-formatbar');
    if (formatbar) {
      formatbar.style.backgroundColor = newDarkMode ? '#1a1a2e' : '#ffffff';
      formatbar.style.borderColor = newDarkMode ? '#2d2d44' : '#ececf2';
    }
    
    const statusbar = document.querySelector('.editor-statusbar');
    if (statusbar) {
      statusbar.style.backgroundColor = newDarkMode ? '#1a1a2e' : '#fafafc';
      statusbar.style.borderColor = newDarkMode ? '#2d2d44' : '#ececf2';
      statusbar.style.color = newDarkMode ? '#9ca3af' : '#a3a3b2';
    }
    
    const titleEl = document.querySelector('.editor-topnav-title');
    if (titleEl) {
      titleEl.style.color = newDarkMode ? '#ffffff' : '#16172b';
    }
    
    document.querySelectorAll('.doc-meta-item').forEach(el => {
      el.style.color = newDarkMode ? '#9ca3af' : '#a3a3b2';
    });
    
    document.querySelectorAll('.doc-tag').forEach(el => {
      el.style.background = newDarkMode ? 'rgba(108, 76, 244, 0.2)' : '#f4f3ff';
      el.style.color = newDarkMode ? '#8b7cf7' : '#6c4cf4';
    });
    
    document.querySelectorAll('.manual-page-break').forEach(el => {
      el.style.borderColor = newDarkMode ? '#6c4cf4' : '#c4b5fd';
    });
    document.querySelectorAll('.manual-page-break span').forEach(el => {
      el.style.background = newDarkMode ? '#1a1a2e' : '#ffffff';
      el.style.color = newDarkMode ? '#8b7cf7' : '#8b5cf6';
    });
    
    document.querySelectorAll('.remote-cursor-flag span').forEach(el => {
      el.style.color = '#ffffff';
    });
    
    const shareModal = document.querySelector('.share-modal');
    if (shareModal) {
      shareModal.style.background = newDarkMode ? '#1a1a2e' : '#ffffff';
      shareModal.style.border = newDarkMode ? '1px solid #2d2d44' : 'none';
    }
    const shareModalTitle = document.querySelector('.share-modal h2');
    if (shareModalTitle) {
      shareModalTitle.style.color = newDarkMode ? '#ffffff' : '#1a1a2e';
    }
    const shareInputs = document.querySelectorAll('.share-modal input, .share-modal select, .share-modal textarea');
    shareInputs.forEach(el => {
      el.style.background = newDarkMode ? '#1a1a2e' : '#ffffff';
      el.style.color = newDarkMode ? '#ffffff' : '#1a1a2e';
      el.style.borderColor = newDarkMode ? '#2d2d44' : '#e5e7eb';
    });
    
    localStorage.setItem('editor_dark_mode', JSON.stringify(newDarkMode));
  };

  const toggleFocusMode = () => {
    setIsFocusMode(!isFocusMode);
  };

  const toggleReadingMode = () => {
    setIsReadingMode(!isReadingMode);
  };

  const handleZoom = (direction) => {
    const newZoom = direction === 'in' ? zoomLevel + 10 : zoomLevel - 10;
    if (newZoom >= 50 && newZoom <= 200) {
      setZoomLevel(newZoom);
      if (editorRef.current) {
        editorRef.current.style.zoom = newZoom / 100;
      }
    }
  };

  // ─── Edit Functions ───────────────────────────────────────────────
  const handleCut = () => {
    document.execCommand('cut');
  };

  const handleCopy = () => {
    document.execCommand('copy');
  };

  const handleSelectAll = () => {
    document.execCommand('selectAll');
  };

  const handleFindReplace = () => {
    setShowFindReplace(!showFindReplace);
    if (!showFindReplace) {
      const selection = window.getSelection();
      if (selection && selection.toString()) {
        setFindText(selection.toString());
      }
    }
  };

  const handleFind = () => {
    if (!findText) return;
    const selection = window.getSelection();
    const range = document.createRange();
    const editor = editorRef.current;
    const text = (() => { const temp = document.createElement('div'); temp.innerHTML = serializeEditorContent(); return temp.innerText; })();
    const index = text.indexOf(findText);
    
    if (index !== -1) {
      const walker = document.createTreeWalker(
        editor,
        NodeFilter.SHOW_TEXT,
        null,
        false
      );
      
      let charCount = 0;
      let node;
      while (node = walker.nextNode()) {
        const nodeText = node.textContent;
        if (charCount + nodeText.length > index) {
          const start = index - charCount;
          const end = start + findText.length;
          range.setStart(node, start);
          range.setEnd(node, end);
          selection.removeAllRanges();
          selection.addRange(range);
          break;
        }
        charCount += nodeText.length;
      }
    } else {
      alert('Text not found');
    }
  };

  const handleReplace = () => {
    if (!findText) return;
    const selection = window.getSelection();
    if (selection.toString() === findText) {
      selection.deleteFromDocument();
      document.execCommand('insertText', false, replaceText);
    }
    handleFind();
  };

  const handleReplaceAll = () => {
    if (!findText) return;
    const text = editorRef.current.innerText;
    const newText = text.replaceAll(findText, replaceText);
    const lines = newText.split('\n');
    const html = lines.map(line => {
      const trimmed = line.trim();
      if (trimmed) {
        return `<div>${trimmed}</div>`;
      }
      return '<div><br></div>';
    }).join('');
    setPagedEditorContent(html);
    setContent(newText);
    contentRef.current = newText;
    updateWordCount();
    autoSave(newText);
  };

  // ─── Share Handler ────────────────────────────────────────────────
  const handleShare = async () => {
    try {
      setShareLoading(true);
      await shareDocument(id, { 
        email: shareEmail, 
        permission,
        message: shareMessage 
      });
      alert("Document Shared Successfully!");
      setShowShareModal(false);
      setShareEmail("");
      setShareMessage("");
    } catch (err) {
      alert(err.response?.data?.error || "Share Failed");
    } finally {
      setShareLoading(false);
    }
  };

  // ─── Word Count Stats ─────────────────────────────────────────────
  const showWordCountStats = () => {
    alert(
      `Document Statistics:\n\n` +
      `Words: ${wordCount}\n` +
      `Characters: ${charCount}\n` +
      `Characters (no spaces): ${content.replace(/\s/g, '').length}\n` +
      `Sentences: ${content.split(/[.!?]+/).filter(s => s.trim()).length}\n` +
      `Paragraphs: ${content.split('\n').filter(p => p.trim()).length}\n` +
      `Reading Time: ${Math.ceil(wordCount / 200)} min\n` +
      `Speaking Time: ${Math.ceil(wordCount / 150)} min`
    );
  };

  // ─── Formatting Check ─────────────────────────────────────────────
  const checkFormatting = (command) => {
    try {
      return document.queryCommandState(command);
    } catch {
      return false;
    }
  };

  // ─── Keyboard Shortcuts ───────────────────────────────────────────
  useEffect(() => {
    if (!isBrowser) return;

    const handleGlobalKeyDown = (e) => {
      if (e.defaultPrevented) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' ||
          (e.key.toLowerCase() === 'z' && e.shiftKey))
      ) {
        e.preventDefault();
        handleRedo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        handleFindReplace();
        return;
      }
    };

    document.addEventListener('keydown', handleGlobalKeyDown);

    return () => {
      document.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [content, history, historyIndex]);

  // ─── Load Dark Mode Preference ────────────────────────────────────
  useEffect(() => {
    const savedDarkMode = localStorage.getItem('editor_dark_mode');
    if (savedDarkMode !== null) {
      const darkMode = JSON.parse(savedDarkMode);
      if (darkMode) {
        setIsDarkMode(true);
        setTimeout(() => {
          if (editorRef.current) {
            toggleDarkMode();
          }
        }, 200);
      }
    }
  }, []);

  // ─── Render ────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading document...</p>
      </div>
    );
  }

  return (
    <div className={`editor-page ${isDarkMode ? 'dark-mode' : ''} ${isFullScreen ? 'fullscreen' : ''}`}>
      {/* Left Sidebar */}
      <div className={`editor-sidebar ${isSidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-logo">
          <span className="logo-icon">✍️</span>
          <span className="logo-text">Write<span className="highlight">Wise</span></span>
        </div>

        <nav className="sidebar-nav">
          <Link to="/dashboard" className="sidebar-nav-item">
            <span className="nav-icon">📊</span> Dashboard
          </Link>
          <Link to="/documents" className="sidebar-nav-item">
            <span className="nav-icon">📄</span> My Documents
          </Link>
          <div className="sidebar-nav-item active">
            <span className="nav-icon">📝</span> Document
            {history.length > 1 && (
              <span className="nav-badge">v{history.length}</span>
            )}
          </div>
          <div className="sidebar-nav-item">
            <span className="nav-icon">📋</span> Outline
          </div>
          <div className="sidebar-nav-item">
            <span className="nav-icon">💬</span> Comments
          </div>
          <div className="sidebar-nav-item">
            <span className="nav-icon">🔄</span> Activity
          </div>
          <div className="sidebar-nav-item">
            <span className="nav-icon">⏳</span> Versions
          </div>
        </nav>

        <div className="sidebar-divider"></div>

        <div className="sidebar-collaborators">
          <div className="section-title">Collaborators</div>
          {collaborators.slice(0, 5).map((collab, index) => (
            <div className="collaborator-item" key={index}>
              <div className="collaborator-avatar" style={{ background: collab.color || '#6c4cf4' }}>
                {collab.initials || '?'}
              </div>
              <div className="collaborator-info">
                <div className="collaborator-name">{collab.username || 'Anonymous'}</div>
                <div className="collaborator-role">
                  {collab.socketId === socket.id ? 'You' : 'Editor'}
                </div>
              </div>
            </div>
          ))}
          <button className="invite-btn" onClick={() => setShowShareModal(true)}>
            <span>+</span> Invite
          </button>
          {Object.entries(typingUsers).map(([socketId, typingUser]) => (
            <div
              className="typing-indicator"
              key={`typing-${socketId}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
                marginTop: '8px',
                fontSize: '12px'
              }}
            >
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  background: typingUser.color || '#6c4cf4',
                  display: 'inline-block',
                  flexShrink: 0
                }}
              />
              <span>
                <strong>{typingUser.username || 'Anonymous'}</strong> is typing…
              </span>
            </div>
          ))}
        </div>

        <div className="version-card">
          <div className="version-title">Version 2</div>
          <div className="version-date">Last edited today at 2:30 PM</div>
          <div className="version-actions">
            <button className="version-btn">History</button>
          </div>
        </div>
      </div>

      {/* Main Editor Area */}
      <div className="editor-main">
        {/* Top Navigation */}
        <div className="editor-topnav">
          <div className="editor-topnav-row">
            <div className="editor-topnav-left">
              <button 
                className="topnav-hamburger" 
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              >
                ☰
              </button>
              
              {isTitleEditing ? (
                <input
                  ref={titleInputRef}
                  type="text"
                  className="editor-topnav-title-input"
                  value={title}
                  onChange={handleTitleChange}
                  onBlur={handleTitleBlur}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.target.blur();
                    }
                  }}
                  placeholder="Document title"
                />
              ) : (
                <span 
                  className="editor-topnav-title"
                  onClick={handleTitleClick}
                  title="Click to rename"
                >
                  {title}
                </span>
              )}
              
              <span className="save-indicator">
                {saving ? (
                  <span className="saving">⏳ Saving...</span>
                ) : lastSaved ? (
                  <span className="saved">✓ Saved</span>
                ) : null}
              </span>
            </div>

            <div className="editor-topnav-right">
              <div className="topnav-avatars">
                {collaborators.slice(0, 3).map((collab, index) => (
                  <div key={collab.socketId || collab.userId || index} className="topnav-avatar" style={{ background: collab.color || '#6c4cf4' }}>
                    {collab.initials || '?'}
                  </div>
                ))}
                {collaborators.length > 3 && (
                  <div className="topnav-avatar-extra">+{collaborators.length - 3}</div>
                )}
              </div>
              <div className="topnav-status">
                {isConnected ? (
                  <span className="status-online">● {Math.max(1, collaborators.length)} online</span>
                ) : (
                  <span className="status-offline">● Offline</span>
                )}
              </div>
              <button className="topnav-icon-btn" title="Comments">💬</button>
              <button className="topnav-icon-btn" title="History">⏳</button>
              <button className="topnav-icon-btn" title="Notifications">🔔</button>
              <button className="topnav-icon-btn" title="Profile">👤</button>
              <button className="share-btn" onClick={() => setShowShareModal(true)}>
                Share
              </button>
            </div>
          </div>

          {/* Menu Bar */}
          <div className="editor-topnav-menu">
            <div className="editor-topnav-center">
              {/* File Menu */}
              <div className="menu-dropdown-wrapper">
                <button className="topnav-menu-item" onClick={() => toggleMenu('file')}>File</button>
                <div className="menu-dropdown" id="menu-file">
                  <div className="menu-group">
                    <div className="menu-group-title">Essential</div>
                    <button className="menu-item" onClick={() => alert('Coming soon!')}>📁 New Folder</button>
                    <button className="menu-item" onClick={() => alert('Coming soon!')}>📂 Open Recent</button>
                    <button className="menu-item" onClick={handleRenameDocument}>✏️ Rename Document</button>
                    <button className="menu-item" onClick={() => alert('Coming soon!')}>📁 Move to Folder</button>
                    <button className="menu-item" onClick={handleDuplicate}>📋 Duplicate Document</button>
                  </div>
                  <div className="menu-divider"></div>
                  <div className="menu-group">
                    <div className="menu-group-title">Download</div>
                    <button className="menu-item" onClick={() => handleDownload('pdf')}>📄 PDF</button>
                    <button className="menu-item" onClick={() => handleDownload('docx')}>📄 DOCX</button>
                    <button className="menu-item" onClick={() => handleDownload('txt')}>📄 TXT</button>
                    <button className="menu-item" onClick={() => handleDownload('md')}>📄 Markdown</button>
                  </div>
                  <div className="menu-divider"></div>
                  <div className="menu-group">
                    <button className="menu-item" onClick={handlePrint}>🖨️ Print</button>
                  </div>
                  <div className="menu-divider"></div>
                  <div className="menu-group">
                    <button className="menu-item delete" onClick={handleMoveToTrash}>🗑️ Move to Trash</button>
                  </div>
                  <div className="menu-divider"></div>
                  <div className="menu-group">
                    <div className="menu-group-title">Document Details</div>
                    <button className="menu-item" onClick={handleShowDocumentDetails}>📊 Document Info</button>
                  </div>
                </div>
              </div>

              {/* Edit Menu */}
              <div className="menu-dropdown-wrapper">
                <button className="topnav-menu-item" onClick={() => toggleMenu('edit')}>Edit</button>
                <div className="menu-dropdown" id="menu-edit">
                  <div className="menu-group">
                    <div className="menu-group-title">Editing</div>
                    <button className="menu-item" onClick={handleUndo}>↩️ Undo</button>
                    <button className="menu-item" onClick={handleRedo}>↪️ Redo</button>
                    <button className="menu-item" onClick={handleCut}>✂️ Cut</button>
                    <button className="menu-item" onClick={handleCopy}>📋 Copy</button>
                    <button className="menu-item" onClick={() => document.execCommand('paste')}>📋 Paste</button>
                    <button className="menu-item" onClick={handleSelectAll}>📋 Select All</button>
                    <button className="menu-item" onClick={handleFindReplace}>🔍 Find & Replace</button>
                  </div>
                  <div className="menu-divider"></div>
                  <div className="menu-group">
                    <div className="menu-group-title">AI Features</div>
                    <button className="menu-item" onClick={() => handleAIAction('rewrite')}>🤖 Rewrite Selection</button>
                    <button className="menu-item" onClick={() => handleAIAction('improve')}>🤖 Improve Writing</button>
                    <button className="menu-item" onClick={() => handleAIAction('grammar')}>🤖 Fix Grammar</button>
                    <button className="menu-item" onClick={() => handleAIAction('shorter')}>🤖 Make Shorter</button>
                    <button className="menu-item" onClick={() => handleAIAction('expand')}>🤖 Expand Text</button>
                    <button className="menu-item" onClick={() => handleAIAction('explain')}>🤖 Explain Selected Text</button>
                  </div>
                </div>
              </div>

              {/* View Menu */}
              <div className="menu-dropdown-wrapper">
                <button className="topnav-menu-item" onClick={() => toggleMenu('view')}>View</button>
                <div className="menu-dropdown" id="menu-view">
                  <div className="menu-group">
                    <div className="menu-group-title">Display</div>
                    <button className="menu-item" onClick={() => handleZoom('in')}>🔍 Zoom In</button>
                    <button className="menu-item" onClick={() => handleZoom('out')}>🔍 Zoom Out</button>
                    <button className="menu-item" onClick={toggleFullScreen}>🖥️ Full Screen</button>
                    <button className="menu-item" onClick={toggleWordCount}>📊 {showWordCount ? 'Hide' : 'Show'} Word Count</button>
                    <button className="menu-item" onClick={() => alert('Coming soon!')}>💬 Show Comments</button>
                  </div>
                  <div className="menu-divider"></div>
                  <div className="menu-group">
                    <div className="menu-group-title">Modes</div>
                    <button className="menu-item" onClick={toggleReadingMode}>📖 {isReadingMode ? 'Exit' : 'Enter'} Reading Mode</button>
                    <button className="menu-item" onClick={toggleDarkMode}> {isDarkMode ? '☀️ Light Mode' : '🌙 Dark Mode'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Insert Menu */}
              <div className="menu-dropdown-wrapper">
                <button className="topnav-menu-item" onClick={() => toggleMenu('insert')}>Insert</button>
                <div className="menu-dropdown" id="menu-insert">
                  <div className="menu-group">
                    <div className="menu-group-title">Structure</div>
                    <button className="menu-item" onClick={() => insertHeading(1)}>📝 Heading 1</button>
                    <button className="menu-item" onClick={() => insertHeading(2)}>📝 Heading 2</button>
                    <button className="menu-item" onClick={() => insertHeading(3)}>📝 Heading 3</button>
                    <button className="menu-item" onClick={insertHorizontalLine}>➖ Horizontal Line</button>
                    <button className="menu-item" onClick={insertPageBreak}>📄 Page Break</button>
                    <button className="menu-item" onClick={insertTable}>📊 Table</button>
                  </div>
                  <div className="menu-divider"></div>
                  <div className="menu-group">
                    <div className="menu-group-title">Lists</div>
                    <button className="menu-item" onClick={() => applyList('bullet')}>• Bullet List</button>
                    <button className="menu-item" onClick={() => applyList('numbered')}>1. Numbered List</button>
                  </div>
                  <div className="menu-divider"></div>
                  <div className="menu-group">
                    <div className="menu-group-title">Elements</div>
                    <button className="menu-item" onClick={insertDateTime}>📅 Date & Time</button>
                    <button className="menu-item" onClick={() => alert('Coming soon!')}>🖼️ Image Upload</button>
                    <button className="menu-item" onClick={insertCodeBlock}>💻 Code Block</button>
                    <button className="menu-item" onClick={insertQuote}>💬 Quote Block</button>
                    <button className="menu-item" onClick={insertEmoji}>😊 Emoji</button>
                    <button className="menu-item" onClick={insertHorizontalLine}>➖ Divider</button>
                  </div>
                </div>
              </div>

              {/* Format Menu */}
              <div className="menu-dropdown-wrapper">
                <button className="topnav-menu-item" onClick={() => toggleMenu('format')}>Format</button>
                <div className="menu-dropdown" id="menu-format">
                  <div className="menu-group">
                    <div className="menu-group-title">Text</div>
                    <button className="menu-item" onClick={() => applyFormatting('bold')}><b>B</b> Bold</button>
                    <button className="menu-item" onClick={() => applyFormatting('italic')}><i>I</i> Italic</button>
                    <button className="menu-item" onClick={() => applyFormatting('underline')}><u>U</u> Underline</button>
                    <button className="menu-item" onClick={() => applyFormatting('strikeThrough')}><s>S</s> Strikethrough</button>
                  </div>
                  <div className="menu-divider"></div>
                  <div className="menu-group">
                    <div className="menu-group-title">Alignment</div>
                    <button className="menu-item" onClick={() => applyAlignment('left')}>≡ Left</button>
                    <button className="menu-item" onClick={() => applyAlignment('center')}>☰ Center</button>
                    <button className="menu-item" onClick={() => applyAlignment('right')}>≡ Right</button>
                    <button className="menu-item" onClick={() => applyAlignment('full')}>≡ Justify</button>
                  </div>
                  <div className="menu-divider"></div>
                  <div className="menu-group">
                    <div className="menu-group-title">Lists</div>
                    <button className="menu-item" onClick={() => applyList('bullet')}>• Bullet List</button>
                    <button className="menu-item" onClick={() => applyList('numbered')}>1. Numbered List</button>
                  </div>
                  <div className="menu-divider"></div>
                  <div className="menu-group">
                    <div className="menu-group-title">Font</div>
                    <div className="menu-item-with-select">
                      <span>Font:</span>
                      <select className="menu-select" value={fontFamily} onChange={(e) => handleFontChange(e.target.value)}>
                        {fontOptions.map(font => (
                          <option key={font} value={font}>{font}</option>
                        ))}
                      </select>
                    </div>
                    <div className="menu-item-with-select">
                      <span>Size:</span>
                      <select className="menu-select" value={fontSize} onChange={(e) => handleFontSizeChange(e.target.value)}>
                        {fontSizeOptions.map(size => (
                          <option key={size} value={size}>{size}px</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="menu-divider"></div>
                  <div className="menu-group">
                    <div className="menu-group-title">Paragraph</div>
                    <div className="menu-item-with-select">
                      <span>Line Spacing:</span>
                      <select className="menu-select" value={lineHeight} onChange={(e) => handleLineHeightChange(e.target.value)}>
                        <option value="1.0">1.0</option>
                        <option value="1.5">1.5</option>
                        <option value="1.8">1.8</option>
                        <option value="2.0">2.0</option>
                        <option value="2.5">2.5</option>
                      </select>
                    </div>
                    <button className="menu-item" onClick={handleIndent}>→ Indent</button>
                    <button className="menu-item" onClick={handleOutdent}>← Outdent</button>
                  </div>
                  <div className="menu-divider"></div>
                  <div className="menu-group">
                    <div className="menu-group-title">Colors</div>
                  </div>
                </div>
              </div>

              {/* Tools Menu */}
              <div className="menu-dropdown-wrapper">
                <button className="topnav-menu-item" onClick={() => toggleMenu('tools')}>Tools</button>
                <div className="menu-dropdown" id="menu-tools">
                  <div className="menu-divider"></div>
                  <div className="menu-group">
                    <div className="menu-group-title">Productivity</div>
                    <button className="menu-item" onClick={showWordCountStats}>📊 Word Count</button>
                    <button className="menu-item" onClick={() => alert(`Reading time: ${getReadingTime()}`)}>⏱️ Reading Time</button>
                    <button className="menu-item" onClick={showWordCountStats}>📈 Document Statistics</button>
                  </div>
                </div>
              </div>

              {/* Extensions Menu */}
              <div className="menu-dropdown-wrapper">
                <button className="topnav-menu-item" onClick={() => toggleMenu('extensions')}>Extensions</button>
                <div className="menu-dropdown" id="menu-extensions">
                  <div className="menu-group">
                    <div className="menu-group-title">Coming Soon</div>
                    <button className="menu-item" onClick={() => alert('Coming soon!')}>🔌 Grammarly</button>
                    <button className="menu-item" onClick={() => alert('Coming soon!')}>📤 Google Drive Export</button>
                    <button className="menu-item" onClick={() => alert('Coming soon!')}>📤 Dropbox Export</button>
                    <button className="menu-item" onClick={() => alert('Coming soon!')}>📝 GitHub Markdown Export</button>
                    <button className="menu-item" onClick={() => alert('Coming soon!')}>🧠 Custom AI Models</button>
                  </div>
                  <div className="menu-divider"></div>
                  <div className="menu-group">
                    <button className="menu-item" onClick={() => alert('No extensions installed.')}>📦 No extensions installed.</button>
                    <button className="menu-item" onClick={() => alert('Browse extensions coming soon!')}>🔍 Browse Extensions</button>
                  </div>
                </div>
              </div>

              {/* Help Menu */}
              <div className="menu-dropdown-wrapper">
                <button className="topnav-menu-item" onClick={() => toggleMenu('help')}>Help</button>
                <div className="menu-dropdown" id="menu-help">
                  <div className="menu-group">
                    <div className="menu-group-title">Support</div>
                    <button className="menu-item" onClick={() => alert('Keyboard shortcuts:\n\nCtrl+Z - Undo\nCtrl+Y - Redo\nCtrl+B - Bold\nCtrl+I - Italic\nCtrl+U - Underline\nCtrl+S - Save\nCtrl+F - Find\nCtrl+A - Select All')}>⌨️ Keyboard Shortcuts</button>
                    <button className="menu-item" onClick={() => alert('User Guide coming soon!')}>📖 User Guide</button>
                    <button className="menu-item" onClick={() => alert('FAQ coming soon!')}>❓ FAQ</button>
                    <button className="menu-item" onClick={() => alert('Report bug: support@writewise.com')}>🐛 Report Bug</button>
                    <button className="menu-item" onClick={() => alert('Contact: support@writewise.com')}>📧 Contact Support</button>
                  </div>
                  <div className="menu-divider"></div>
                  <div className="menu-group">
                    <div className="menu-group-title">About</div>
                    <button className="menu-item" onClick={() => alert(
                      'WriteWise\n\n' +
                      'AI-Powered Writing Platform\n' +
                      'Version 1.0\n\n' +
                      'Built with:\n' +
                      '• React\n' +
                      '• Node.js\n' +
                      '• Express\n' +
                      '• MySQL\n' +
                      '• Socket.io\n' +
                      '• DeepSeek AI\n\n' +
                      '© 2024 WriteWise'
                    )}>ℹ️ About</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Formatting Toolbar */}
        <div className="editor-formatbar">
          <button 
            className="format-btn" 
            title="Undo (Ctrl+Z)"
            onClick={handleUndo}
            disabled={historyIndex <= 0}
          >
            ↩️
          </button>
          <button 
            className="format-btn" 
            title="Redo (Ctrl+Y)"
            onClick={handleRedo}
            disabled={historyIndex >= history.length - 1}
          >
            ↪️
          </button>
          
          <div className="format-divider"></div>
          
          <select 
            className="format-select"
            value={fontFamily}
            onChange={(e) => handleFontChange(e.target.value)}
          >
            {fontOptions.map(font => (
              <option key={font} value={font}>{font}</option>
            ))}
          </select>
          
          <select 
            className="format-select format-select-small"
            value={fontSize}
            onChange={(e) => handleFontSizeChange(e.target.value)}
          >
            {fontSizeOptions.map(size => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
          
          <div className="format-divider"></div>
          
          <button 
            className={`format-btn ${checkFormatting('bold') ? 'active' : ''}`}
            title="Bold (Ctrl+B)"
            onClick={() => applyFormatting('bold')}
          >
            <strong>B</strong>
          </button>
          <button 
            className={`format-btn ${checkFormatting('italic') ? 'active' : ''}`}
            title="Italic (Ctrl+I)"
            onClick={() => applyFormatting('italic')}
          >
            <em>I</em>
          </button>
          <button 
            className={`format-btn ${checkFormatting('underline') ? 'active' : ''}`}
            title="Underline (Ctrl+U)"
            onClick={() => applyFormatting('underline')}
          >
            <u>U</u>
          </button>
          <button 
            className={`format-btn ${checkFormatting('strikeThrough') ? 'active' : ''}`}
            title="Strikethrough"
            onClick={() => applyFormatting('strikeThrough')}
          >
            <s>S</s>
          </button>
          
          <div className="format-divider"></div>
          
          <button 
            className={`format-btn ${textAlign === 'left' ? 'active' : ''}`}
            title="Align Left"
            onClick={() => applyAlignment('left')}
          >
            ≡
          </button>
          <button 
            className={`format-btn ${textAlign === 'center' ? 'active' : ''}`}
            title="Align Center"
            onClick={() => applyAlignment('center')}
          >
            ☰
          </button>
          <button 
            className={`format-btn ${textAlign === 'right' ? 'active' : ''}`}
            title="Align Right"
            onClick={() => applyAlignment('right')}
          >
            ≡
          </button>
          <button 
            className={`format-btn ${textAlign === 'justify' ? 'active' : ''}`}
            title="Justify"
            onClick={() => applyAlignment('full')}
          >
            ≡
          </button>
          
          <div className="format-divider"></div>
          
          <button 
            className="format-btn" 
            title="Bullet List"
            onClick={() => applyList('bullet')}
          >
            • 
          </button>
          <button 
            className="format-btn" 
            title="Numbered List"
            onClick={() => applyList('numbered')}
          >
            1.
          </button>
          <button 
            className="format-btn" 
            title="Checklist"
            onClick={applyChecklist}
          >
            ☑
          </button>
          
          <div className="format-divider"></div>
          
          <button className="format-btn" title="Indent" onClick={handleIndent}>→</button>
          <button className="format-btn" title="Outdent" onClick={handleOutdent}>←</button>
          
          <div className="format-divider"></div>
          
          <button className="format-btn" title="Insert Link" onClick={insertLink}>🔗</button>
          <button
            className="format-btn"
            title="Insert Image"
            onClick={handleInsertImage}
            type="button"
          >
            🖼️
          </button>
          <button className="format-btn" title="Insert Table" onClick={insertTable}>📊</button>
          <button className="format-btn" title="Insert Emoji" onClick={insertEmoji}>😊</button>
          <button className="format-btn" title="More">⋯</button>
        </div>

        {/* Find & Replace Panel */}
        {showFindReplace && (
          <div className="find-replace-panel">
            <div className="find-replace-row">
              <input
                type="text"
                placeholder="Find..."
                value={findText}
                onChange={(e) => setFindText(e.target.value)}
                className="find-input"
              />
              <button onClick={handleFind} className="find-btn">Find</button>
            </div>
            <div className="find-replace-row">
              <input
                type="text"
                placeholder="Replace with..."
                value={replaceText}
                onChange={(e) => setReplaceText(e.target.value)}
                className="find-input"
              />
              <button onClick={handleReplace} className="find-btn">Replace</button>
              <button onClick={handleReplaceAll} className="find-btn">Replace All</button>
              <button onClick={() => setShowFindReplace(false)} className="find-btn close-btn">✕</button>
            </div>
          </div>
        )}

        {/* Document Canvas */}
        <div className={`editor-canvas ${isFocusMode ? 'focus-mode' : ''} ${isReadingMode ? 'reading-mode' : ''}`}>
          <div className="document-pages-wrapper" style={{ width: '100%', maxWidth: '900px' }}>
            <div className="doc-editor-content-wrapper" style={{ position: 'relative', width: '100%' }}>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageSelected}
                style={{ display: 'none' }}
              />

              <div
                ref={editorRef}
                className="doc-editor-content"
                contentEditable="true"
                suppressContentEditableWarning
                onInput={handleEditorInput}
                onPaste={handlePaste}
                onBlur={handleEditorBlur}
                onKeyDown={handleKeyDown}
                onKeyUp={handleCursorActivity}
                onClick={handleCursorActivity}
                onFocus={handleCursorActivity}
                style={{
                  fontFamily: fontFamily,
                  fontSize: fontSize + 'px',
                  textAlign: textAlign,
                  lineHeight: lineHeight,
                  outline: 'none',
                  color: isDarkMode ? '#ffffff' : '#16172b',
                  wordWrap: 'break-word',
                  overflowWrap: 'break-word',
                  wordBreak: 'break-word',
                  whiteSpace: 'pre-wrap',
                  maxWidth: '100%',
                }}
              />
              {Object.values(remoteCursors).map((cursor) => (
                <RemoteCursorFlag key={cursor.userId} cursor={cursor} editorRef={editorRef} />
              ))}
            </div>
          </div>
        </div>

        {/* Status Bar */}
        <div className="editor-statusbar">
          <div className="statusbar-left">
            <span className="page-indicator">Page {currentPage} of {pageCount}</span>
            {showWordCount && (
              <>
                <span>{wordCount} words</span>
                <span>{charCount} characters</span>
              </>
            )}
            <span>|</span>
            <span>Font: {fontFamily}</span>
            <span>{fontSize}px</span>
            <span>Zoom: {zoomLevel}%</span>
            {isConnected && (
              <span className="status-online">● {Math.max(1, collaborators.length)} online</span>
            )}
          </div>
          <div className="statusbar-right">
            <span>Reading time: {getReadingTime()}</span>
            <span>English (US)</span>
            <span>✓ Auto-save</span>
          </div>
        </div>
      </div>

      {/* Share Modal */}
      {showShareModal && (
        <div className="share-modal-overlay" onClick={() => setShowShareModal(false)}>
          <div className="share-modal" onClick={(e) => e.stopPropagation()}>
            <h2>Share Document</h2>
            
            <input
              type="email"
              placeholder="Enter user's email"
              value={shareEmail}
              onChange={(e) => setShareEmail(e.target.value)}
            />
            
            <textarea
              placeholder="Add a personal message (optional)"
              value={shareMessage}
              onChange={(e) => setShareMessage(e.target.value)}
              style={{
                width: '100%',
                padding: '12px 16px',
                border: '1px solid #e5e7eb',
                borderRadius: '8px',
                fontSize: '14px',
                fontFamily: 'inherit',
                resize: 'vertical',
                minHeight: '60px',
                marginBottom: '12px',
                outline: 'none'
              }}
            />
            
            <select value={permission} onChange={(e) => setPermission(e.target.value)}>
              <option value="viewer">Viewer</option>
              <option value="editor">Editor</option>
            </select>
            
            <div className="share-actions">
              <button onClick={() => {
                setShowShareModal(false);
                setShareEmail("");
                setShareMessage("");
              }}>
                Cancel
              </button>
              <button onClick={handleShare} disabled={shareLoading}>
                {shareLoading ? "Sharing..." : "Share"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI Assistant Panel */}
      <div className={`editor-ai-panel ${isAiOpen ? 'open' : ''}`}>
        <AIAssistant 
          documentContent={content} 
          onApplySuggestion={applyAISuggestion}
        />
      </div>
    </div>
  );
};

// ─── Menu Toggle Helper ────────────────────────────────────────────
const toggleMenu = (menuId) => {
  if (!isBrowser) return;
  
  document.querySelectorAll('.menu-dropdown.open').forEach(el => {
    if (el.id !== `menu-${menuId}`) {
      el.classList.remove('open');
    }
  });
  
  const menu = document.getElementById(`menu-${menuId}`);
  if (menu) {
    menu.classList.toggle('open');
  }
};

// ─── Close menus when clicking outside ─────────────────────────────
if (isBrowser) {
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.menu-dropdown-wrapper')) {
      document.querySelectorAll('.menu-dropdown.open').forEach(el => {
        el.classList.remove('open');
      });
    }
  });
}

export default Editor;