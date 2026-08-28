import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import DocumentMenu from '../components/DocumentMenu';
import './Documents.css';
import { getDocuments, getSharedDocuments, updateDocument, deleteDocument, starDocument } from '../services/api';

const Documents = () => {
  const navigate = useNavigate();

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('all');
  const [sharedDocs, setSharedDocs] = useState([]);

  useEffect(() => {
    fetchDocuments();
  }, []);

  // Fetch both owned and shared
const fetchDocuments = async () => {
  try {
    setLoading(true);
    setError('');

    const response = await getDocuments();
    setDocuments(Array.isArray(response.data) ? response.data : []);
    
    // ✅ Fetch shared documents
    try {
      const sharedResponse = await getSharedDocuments();
      setSharedDocs(Array.isArray(sharedResponse.data) ? sharedResponse.data : []);
    } catch (err) {
      setSharedDocs([]);
    }
  } catch (err) {
    console.error('Error fetching documents:', err);
    setError(err.response?.data?.error || 'Failed to load documents');
  } finally {
    setLoading(false);
  }
};

  const handleRename = async (id, newTitle) => {
  try {
    setError('');
    
    const response = await updateDocument(id, { title: newTitle });
    console.log('✅ Rename response:', response.data);
    
    // Update local state with server response
    const updatedDoc = response.data?.document;
    if (updatedDoc) {
      setDocuments((current) =>
        current.map((doc) =>
          doc.id === id ? { ...doc, title: updatedDoc.title || newTitle } : doc
        )
      );
      setSharedDocs((current) =>
        current.map((doc) =>
          doc.id === id ? { ...doc, title: updatedDoc.title || newTitle } : doc
        )
      );
    } else {
      // Fallback: just update locally
      setDocuments((current) =>
        current.map((doc) =>
          doc.id === id ? { ...doc, title: newTitle } : doc
        )
      );
      setSharedDocs((current) =>
        current.map((doc) =>
          doc.id === id ? { ...doc, title: newTitle } : doc
        )
      );
    }
  } catch (err) {
    console.error('Error renaming document:', err);
    setError(err.response?.data?.error || 'Failed to rename document');
    throw err;
  }
};

  const handleDelete = async (id) => {
    try {
      setError('');
      await deleteDocument(id);
      setDocuments((current) => current.filter((doc) => doc.id !== id));
    } catch (err) {
      console.error('Error deleting document:', err);
      setError(err.response?.data?.error || 'Failed to move document to Trash');
      throw err;
    }
  };

  const handleStar = async (id) => {
    try {
      setError('');

      const response = await starDocument(id);

      const serverValue = response.data?.is_starred;
      const hasServerValue = typeof serverValue !== 'undefined';

      setDocuments((current) =>
        current.map((doc) =>
          doc.id === id
            ? {
                ...doc,
                is_starred: hasServerValue
                  ? Boolean(serverValue)
                  : !Boolean(doc.is_starred)
              }
            : doc
        )
      );
    } catch (err) {
      console.error('Error starring document:', err);
      setError(err.response?.data?.error || 'Failed to update star status');
      throw err;
    }
  };

  const filteredDocs = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return documents.filter((doc) => {
      const matchesSearch =
        !search || (doc.title || '').toLowerCase().includes(search);

      const matchesView =
        viewMode === 'all' || Boolean(doc.is_starred);

      return matchesSearch && matchesView;
    });
  }, [documents, searchTerm, viewMode]);

  const timeAgo = (date) => {
    if (!date) return 'Just now';

    const diff = Math.floor((Date.now() - new Date(date).getTime()) / 1000);

    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)} minutes ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} hours ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)} days ago`;

    return new Date(date).toLocaleDateString();
  };

  return (
    <div className="app-layout">
      <Sidebar onSearch={setSearchTerm} />

      <div className="main-content">
        <div className="documents-header">
          <div className="header-left">
            <h1>My Documents</h1>

            <div className="view-filters">
              <button
                className={`filter-btn ${viewMode === 'all' ? 'active' : ''}`}
                onClick={() => setViewMode('all')}
              >
                All ({documents.length + sharedDocs.length})
              </button>
              <button className={`filter-btn ${viewMode === 'owned' ? 'active' : ''}`} onClick={() => setViewMode('owned')}>
                📄 Owned ({documents.length})
              </button>
              <button className={`filter-btn ${viewMode === 'shared' ? 'active' : ''}`} onClick={() => setViewMode('shared')}>
                📤 Shared ({sharedDocs.length})
              </button>
              <button
                className={`filter-btn ${viewMode === 'starred' ? 'active' : ''}`}
                onClick={() => setViewMode('starred')}
              >
                ⭐ Starred
              </button>
            </div>
          </div>

          <button
            className="new-doc-btn"
            onClick={() => navigate('/editor/new')}
          >
            + New Document
          </button>
        </div>

        {error && (
          <div className="error-message">
            ⚠️ {error}
            <button onClick={fetchDocuments} className="retry-btn">
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="loading-container">
            <div className="loading-spinner"></div>
            <p>Loading documents...</p>
          </div>
        ) : (
          <>
            <div className="documents-table">
              <div className="table-header">
                <span>NAME</span>
                <span>OWNER</span>
                <span>LAST MODIFIED</span>
                <span>ACTIONS</span>
              </div>

              {filteredDocs.length === 0 ? (
                <div className="empty-state">
                  <p>
                    {searchTerm
                      ? 'No documents match your search'
                      : viewMode === 'starred'
                        ? 'No starred documents yet'
                        : 'No documents yet'}
                  </p>
                </div>
              ) : (
                filteredDocs.map((doc) => (
                  <div key={doc.id} className="table-row">
                    <span
                      className="doc-name"
                      onClick={() => navigate(`/editor/${doc.id}`)}
                    >
                      {Boolean(doc.is_starred) && '⭐ '}
                      {doc.title || 'Untitled Document'}
                    </span>

                    <span className="doc-owner">
                      {doc.owner_name || 'You'}
                    </span>

                    <span className="doc-modified">
                      {timeAgo(doc.updated_at || doc.created_at)}
                    </span>

                    <span
                      className="doc-actions"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <DocumentMenu
                        doc={doc}
                        onRename={handleRename}
                        onDelete={handleDelete}
                        onStar={handleStar}
                        isStarred={Boolean(doc.is_starred)}
                      />
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="documents-footer">
              <span>
                Showing {filteredDocs.length} of {documents.length} documents
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Documents;
