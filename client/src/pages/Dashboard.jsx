// client/src/pages/Dashboard.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Sidebar from '../components/Sidebar';
import DocumentMenu from '../components/DocumentMenu';
import { getDocuments, getSharedDocuments, createDocument, updateDocument, deleteDocument, starDocument } from '../services/api';
import AIChatModal from '../components/AIChatModal';
import './Dashboard.css';

const Dashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [documents, setDocuments] = useState([]);
  const [sharedDocs, setSharedDocs] = useState([]);
  const [recentDocs, setRecentDocs] = useState([]);
  const [allDocs, setAllDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [isChatOpen, setIsChatOpen] = useState(false);

  useEffect(() => {
    fetchDocuments();
  }, []);

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      
      // Get OWNED documents
      const response = await getDocuments();
      const docs = response.data || [];
      setDocuments(docs);
      
      // Get SHARED documents
      try {
        const sharedResponse = await getSharedDocuments();
        const shared = sharedResponse.data || [];
        setSharedDocs(shared);
      } catch (sharedError) {
        console.log('No shared documents found');
        setSharedDocs([]);
      }
    } catch (error) {
      console.error('Error fetching documents:', error);
      setError('Failed to load documents');
    } finally {
      setLoading(false);
    }
  };

  // Update allDocs whenever documents or sharedDocs change
  useEffect(() => {
    const combined = [...documents, ...sharedDocs];
    setAllDocs(combined);
    
    // Update recent docs (sorted by updated_at)
    const sorted = [...combined].sort((a, b) => 
      new Date(b.updated_at) - new Date(a.updated_at)
    );
    setRecentDocs(sorted.slice(0, 4));
  }, [documents, sharedDocs]);

  const handleCreateDocument = async () => {
    try {
      setCreating(true);
      setError('');
      const response = await createDocument({
        title: 'Untitled Document',
        content: ''
      });
      navigate(`/editor/${response.data.id}`);
    } catch (error) {
      console.error('Error creating document:', error);
      setError(error.response?.data?.error || 'Failed to create document');
    } finally {
      setCreating(false);
    }
  };

  const handleRename = async (id, newTitle) => {
    try {
      await updateDocument(id, { title: newTitle });
      await fetchDocuments();
    } catch (error) {
      console.error('Error renaming document:', error);
      setError('Failed to rename document');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteDocument(id);
      await fetchDocuments();
    } catch (error) {
      console.error('Error deleting document:', error);
      setError('Failed to delete document');
    }
  };

  const handleStar = async (id) => {
    try {
      await starDocument(id);
      await fetchDocuments();
    } catch (error) {
      console.error('Error starring document:', error);
      setError('Failed to update star status');
    }
  };

  const handleSearch = (term) => {
    setSearchTerm(term);
    // Filter documents based on search term
    if (term && term.trim()) {
      const filtered = allDocs.filter(doc => 
        doc.title?.toLowerCase().includes(term.toLowerCase())
      );
      const sorted = [...filtered].sort((a, b) => 
        new Date(b.updated_at) - new Date(a.updated_at)
      );
      setRecentDocs(sorted.slice(0, 4));
    } else {
      // Reset to recent docs
      const sorted = [...allDocs].sort((a, b) => 
        new Date(b.updated_at) - new Date(a.updated_at)
      );
      setRecentDocs(sorted.slice(0, 4));
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getFileIcon = (docName) => {
    const name = docName.toLowerCase();
    if (name.includes('research') || name.includes('paper')) return '📄';
    if (name.includes('marketing') || name.includes('strategy')) return '📊';
    if (name.includes('meeting') || name.includes('notes')) return '📝';
    if (name.includes('report')) return '📈';
    if (name.includes('product') || name.includes('prd')) return '📋';
    if (name.includes('roadmap')) return '🗺️';
    return '📄';
  };

  const timeAgo = (date) => {
    if (!date) return 'Just now';
    const now = new Date();
    const diff = Math.floor((now - new Date(date)) / 1000);
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)} minutes ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} hours ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)} days ago`;
    return new Date(date).toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="app-layout">
        <Sidebar onSearch={handleSearch} />
        <div className="main-content">
          <div className="loading-container">
            <div className="loading-spinner"></div>
            <p>Loading documents...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-layout">
      <Sidebar onSearch={handleSearch} onOpenChat={() => setIsChatOpen(true)} />
      <div className="main-content">
        <div className="dashboard-header">
          <div>
            <h1>Welcome back, {user?.username || 'User'}! 🎉</h1>
            <p>Here's what's happening with your work today.</p>
          </div>
          <div className="header-actions">
            <button 
              className="chat-btn" 
              onClick={() => setIsChatOpen(true)}
            >
              💬 Chat with AI
            </button>
            <button 
              className="new-doc-btn" 
              onClick={handleCreateDocument}
              disabled={creating}
            >
              {creating ? 'Creating...' : '✚ New Document'}
            </button>
            <button 
              className="logout-btn" 
              onClick={handleLogout}
              title="Logout"
            >
              🚪 Logout
            </button>
          </div>
        </div>

        {error && (
          <div className="error-message">
            ⚠️ {error}
          </div>
        )}

        {/* ===== RECENT DOCUMENTS SECTION ===== */}
        <div className="dashboard-grid">
          <div className="dashboard-column">
            <h3>Recent Documents</h3>
            <div className="doc-list">
              {recentDocs.length === 0 ? (
                <div className="empty-state">
                  <p>No documents yet. Create your first document!</p>
                </div>
              ) : (
                recentDocs.map((doc) => {
                  // Check if this is a shared document
                  const isShared = sharedDocs.some(d => d.id === doc.id);
                  return (
                    <div key={doc.id} className="doc-item">
                      <div className="doc-info" onClick={() => navigate(`/editor/${doc.id}`)}>
                        <span className="doc-icon">{getFileIcon(doc.title)}</span>
                        <div>
                          <div className="doc-name">
                            {doc.title || 'Untitled Document'}
                            {isShared && <span style={{ fontSize: '12px', color: '#6b7280', marginLeft: '8px' }}>📤</span>}
                          </div>
                          <div className="doc-meta">
                            {isShared ? `Shared by ${doc.owner_name || 'Unknown'}` : `Updated ${timeAgo(doc.updated_at || doc.created_at)}`}
                          </div>
                        </div>
                      </div>
                      <DocumentMenu
                        doc={doc}
                        onRename={handleRename}
                        onDelete={handleDelete}
                        onStar={handleStar}
                        isStarred={doc.is_starred || false}
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="dashboard-column">
            <h3>Recent Activity</h3>
            <div className="activity-list">
              {allDocs.length === 0 ? (
                <div className="empty-state">
                  <p>No recent activity. Start writing!</p>
                </div>
              ) : (
                allDocs.slice(0, 5).map((doc) => (
                  <div key={doc.id} className="activity-item">
                    <div className="activity-text">
                      <span className="activity-icon">📝</span>
                      <span className="activity-doc">{doc.title || 'Untitled'}</span>
                      <span className="activity-action">was updated</span>
                    </div>
                    <span className="activity-time">{timeAgo(doc.updated_at)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* ===== SHARED WITH YOU SECTION ===== */}
        <div className="dashboard-grid" style={{ marginTop: '32px' }}>
          <div className="dashboard-column" style={{ gridColumn: '1 / -1' }}>
            <h3>📤 Shared With You</h3>
            <div className="doc-list">
              {sharedDocs.length === 0 ? (
                <div className="empty-state">
                  <p style={{ fontSize: '14px', color: '#6b7280' }}>
                    No documents shared with you yet.
                    <br />
                    <span style={{ fontSize: '13px', color: '#9ca3af' }}>
                      When someone shares a document with you, it will appear here.
                    </span>
                  </p>
                </div>
              ) : (
                sharedDocs.map((doc) => (
                  <div key={doc.id} className="doc-item">
                    <div className="doc-info" onClick={() => navigate(`/editor/${doc.id}`)}>
                      <span className="doc-icon">📤</span>
                      <div>
                        <div className="doc-name">{doc.title || 'Untitled Document'}</div>
                        <div className="doc-meta">
                          <span>Owner: {doc.owner_name || 'Unknown'}</span>
                          <span style={{ margin: '0 6px' }}>·</span>
                          <span>Updated {timeAgo(doc.updated_at || doc.created_at)}</span>
                          {doc.permission && (
                            <>
                              <span style={{ margin: '0 6px' }}>·</span>
                              <span style={{ 
                                fontSize: '11px', 
                                background: doc.permission === 'edit' ? '#dcfce7' : '#e0e7ff',
                                color: doc.permission === 'edit' ? '#166534' : '#3730a3',
                                padding: '1px 10px',
                                borderRadius: '12px'
                              }}>
                                {doc.permission === 'edit' ? '✏️ Can Edit' : '👁️ Can View'}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <DocumentMenu
                      doc={doc}
                      onRename={handleRename}
                      onDelete={handleDelete}
                      onStar={handleStar}
                      isStarred={doc.is_starred || false}
                    />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* ===== DOCUMENT STATS ===== */}
        <div style={{ 
          marginTop: '24px', 
          padding: '16px', 
          background: '#f9fafb', 
          borderRadius: '8px',
          display: 'flex',
          gap: '32px',
          flexWrap: 'wrap',
          border: '1px solid #e5e7eb'
        }}>
          <div>
            <span style={{ fontSize: '13px', color: '#6b7280' }}>Total Documents</span>
            <div style={{ fontSize: '20px', fontWeight: '600', color: '#111827' }}>
              {allDocs.length}
            </div>
          </div>
          <div>
            <span style={{ fontSize: '13px', color: '#6b7280' }}>Your Documents</span>
            <div style={{ fontSize: '20px', fontWeight: '600', color: '#111827' }}>
              {documents.length}
            </div>
          </div>
          <div>
            <span style={{ fontSize: '13px', color: '#6b7280' }}>Shared With You</span>
            <div style={{ fontSize: '20px', fontWeight: '600', color: '#111827' }}>
              {sharedDocs.length}
            </div>
          </div>
          <div>
            <span style={{ fontSize: '13px', color: '#6b7280' }}>Starred</span>
            <div style={{ fontSize: '20px', fontWeight: '600', color: '#111827' }}>
              {allDocs.filter(d => d.is_starred).length}
            </div>
          </div>
        </div>
      </div>

      {/* AI Chat Modal */}
      <AIChatModal 
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        documentContent=""
      />
    </div>
  );
};

export default Dashboard;