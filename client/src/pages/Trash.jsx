import React, { useEffect, useState } from 'react';
import Sidebar from '../components/Sidebar';
import {
  getTrash,
  restoreDocument,
  deletePermanent,
  emptyTrash
} from '../services/api';
import './Documents.css';
import './Trash.css';

const Trash = () => {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionId, setActionId] = useState(null);
  const [emptying, setEmptying] = useState(false);

  useEffect(() => {
    fetchTrash();
  }, []);

  const fetchTrash = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await getTrash();
      setDocuments(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      console.error('Error fetching trash:', err);
      setError(err.response?.data?.error || 'Failed to load trash');
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (id) => {
    if (actionId || emptying) return;

    try {
      setActionId(id);
      setError('');

      await restoreDocument(id);
      setDocuments((current) => current.filter((doc) => doc.id !== id));
    } catch (err) {
      console.error('Error restoring document:', err);
      setError(err.response?.data?.error || 'Failed to restore document');
    } finally {
      setActionId(null);
    }
  };

  const handleDeletePermanent = async (id) => {
    if (actionId || emptying) return;

    const confirmed = window.confirm(
      'Delete this document permanently? This cannot be undone.'
    );

    if (!confirmed) return;

    try {
      setActionId(id);
      setError('');

      await deletePermanent(id);
      setDocuments((current) => current.filter((doc) => doc.id !== id));
    } catch (err) {
      console.error('Error deleting permanently:', err);
      setError(
        err.response?.data?.error || 'Failed to permanently delete document'
      );
    } finally {
      setActionId(null);
    }
  };

  const handleEmptyTrash = async () => {
    if (actionId || emptying || documents.length === 0) return;

    const confirmed = window.confirm(
      `Permanently delete all ${documents.length} documents in Trash? This cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setEmptying(true);
      setError('');

      await emptyTrash();
      setDocuments([]);
    } catch (err) {
      console.error('Error emptying trash:', err);
      setError(err.response?.data?.error || 'Failed to empty trash');
    } finally {
      setEmptying(false);
    }
  };

  const getDaysLeft = (deletedAt) => {
    if (!deletedAt) return 30;

    const expiresAt = new Date(deletedAt).getTime() + 30 * 24 * 60 * 60 * 1000;
    const millisecondsLeft = expiresAt - Date.now();

    if (millisecondsLeft <= 0) return 0;

    return Math.ceil(millisecondsLeft / (24 * 60 * 60 * 1000));
  };

  const formatDeletedDate = (date) => {
    if (!date) return 'Unknown';

    return new Date(date).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="app-layout">
        <Sidebar />

        <div className="main-content">
          <div className="loading-container">
            <div className="loading-spinner"></div>
            <p>Loading trash...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-layout">
      <Sidebar />

      <div className="main-content">
        <div className="documents-header">
          <div className="header-left">
            <h1>🗑️ Trash</h1>
            <p className="trash-description">
              Deleted documents are automatically removed after 30 days.
            </p>
          </div>

          {documents.length > 0 && (
            <button
              className="new-doc-btn trash-empty-button"
              onClick={handleEmptyTrash}
              disabled={Boolean(actionId) || emptying}
            >
              {emptying ? 'Deleting...' : 'Empty Trash'}
            </button>
          )}
        </div>

        {error && (
          <div className="error-message">
            ⚠️ {error}
            <button onClick={fetchTrash} className="retry-btn">
              Retry
            </button>
          </div>
        )}

        <div className="documents-table trash-table">
          <div className="table-header trash-table-header">
            <span>NAME</span>
            <span>DELETED</span>
            <span>EXPIRES</span>
            <span>ACTIONS</span>
          </div>

          {documents.length === 0 ? (
            <div className="empty-state">
              <p className="trash-empty-title">✨ Trash is empty</p>
              <p>Deleted documents will appear here for 30 days.</p>
            </div>
          ) : (
            documents.map((doc) => {
              const busy = actionId === doc.id || emptying;
              const daysLeft = getDaysLeft(doc.deleted_at);

              return (
                <div key={doc.id} className="table-row trash-row">
                  <span className="doc-name">
                    {doc.title || 'Untitled Document'}
                  </span>

                  <span className="doc-modified">
                    {formatDeletedDate(doc.deleted_at)}
                  </span>

                  <span className="trash-expiry">
                    {daysLeft === 1 ? '1 day left' : `${daysLeft} days left`}
                  </span>

                  <span className="doc-actions trash-actions">
                    <button
                      type="button"
                      className="trash-action restore"
                      onClick={() => handleRestore(doc.id)}
                      disabled={busy}
                    >
                      {busy ? '...' : '↩ Restore'}
                    </button>

                    <button
                      type="button"
                      className="trash-action permanent"
                      onClick={() => handleDeletePermanent(doc.id)}
                      disabled={busy}
                    >
                      {busy ? '...' : 'Delete forever'}
                    </button>
                  </span>
                </div>
              );
            })
          )}
        </div>

        {documents.length > 0 && (
          <div className="documents-footer">
            <span>{documents.length} items in Trash</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default Trash;
