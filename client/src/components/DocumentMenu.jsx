// client/src/components/DocumentMenu.jsx
import React, { useState } from 'react';
import './DocumentMenu.css';

const DocumentMenu = ({ doc, onRename, onDelete, onStar, isStarred }) => {
  const [isRenaming, setIsRenaming] = useState(false);
  const [newTitle, setNewTitle] = useState(doc?.title || 'Untitled');

  const safeDoc = doc || { id: 'temp', title: 'Untitled' };

  const handleRenameSubmit = () => {
    if (newTitle.trim() && safeDoc.id) {
      onRename(safeDoc.id, newTitle);
      setIsRenaming(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleRenameSubmit();
    }
    if (e.key === 'Escape') {
      setIsRenaming(false);
      setNewTitle(safeDoc.title);
    }
  };

  const handleDelete = (e) => {
    e.stopPropagation();
    if (window.confirm(`Are you sure you want to delete "${safeDoc.title}"?`)) {
      onDelete(safeDoc.id);
    }
  };

  const handleStar = (e) => {
    e.stopPropagation();
    if (safeDoc.id) {
      onStar(safeDoc.id);
    }
  };

  if (!doc) {
    return null;
  }

  return (
    <div className="document-menu">
      {/* Action Buttons - visible on hover */}
      <div className="menu-actions">
        <button
          className="menu-action-btn star-btn"
          onClick={handleStar}
          title={isStarred ? 'Unstar' : 'Star'}
        >
          {isStarred ? '⭐' : '☆'}
        </button>
        <button
          className="menu-action-btn rename-btn"
          onClick={(e) => {
            e.stopPropagation();
            setIsRenaming(true);
            setNewTitle(safeDoc.title);
          }}
          title="Rename"
        >
          ✏️
        </button>
        <button
          className="menu-action-btn delete-btn"
          onClick={handleDelete}
          title="Delete"
        >
          🗑️
        </button>
      </div>

      {/* Rename Modal */}
      {isRenaming && (
        <div className="rename-modal" onClick={(e) => e.stopPropagation()}>
          <div className="rename-modal-content">
            <h4>Rename Document</h4>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={handleKeyDown}
              autoFocus
              onClick={(e) => e.stopPropagation()}
            />
            <div className="rename-modal-actions">
              <button 
                onClick={() => {
                  setIsRenaming(false);
                  setNewTitle(safeDoc.title);
                }}
              >
                Cancel
              </button>
              <button onClick={handleRenameSubmit} className="primary">
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DocumentMenu;