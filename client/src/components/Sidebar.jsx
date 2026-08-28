// client/src/components/Sidebar.jsx
import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Sidebar.css';

const Sidebar = ({ onSearch, onOpenChat }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');

  const menuItems = [
    { path: '/dashboard', icon: '📊', label: 'Dashboard' },
    { path: '/documents', icon: '📄', label: 'My Documents' },
    { path: '/templates', icon: '📋', label: 'Templates' },
    { path: '/trash', icon: '🗑️', label: 'Trash' },
  ];

  const toolsItems = [
    { icon: '🔍', label: 'Document Review', action: 'review' },
    { icon: '✚', label: 'New', action: 'new' },
    { icon: '💬', label: 'Chat with AI', action: 'chat' },
    { icon: '📋', label: 'Templates', action: 'templates' },
  ];

  const handleToolClick = (action) => {
    switch(action) {
      case 'review':
        navigate('/documents');
        break;
      case 'new':
        navigate('/editor/new');
        break;
      case 'chat':
        if (onOpenChat) {
          onOpenChat();
        } else {
          navigate('/dashboard');
          setTimeout(() => {
            navigate('/dashboard', { state: { openChat: true } });
          }, 100);
        }
        break;
      case 'templates':
        if (typeof window !== 'undefined') {
          alert('Templates feature coming soon!');
        }
        break;
      default:
        break;
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleSearch = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    if (onSearch) {
      onSearch(value);
    }
  };

  return (
    <div className="sidebar">
      <div className="sidebar-brand">
        <span className="brand-icon">✍️</span>
        <span className="brand-name">WriteWise</span>
      </div>

      <div className="sidebar-search">
        <span className="search-icon">🔍</span>
        <input
          type="text"
          placeholder="Search documents"
          value={searchTerm}
          onChange={handleSearch}
        />
        <span className="shortcut">Ctrl /</span>
      </div>

      <nav className="sidebar-nav">
        {menuItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-label">{item.label}</span>
          </Link>
        ))}
      </nav>

      <div className="sidebar-divider">TOOLS</div>
      <nav className="sidebar-nav">
        {toolsItems.map((item, index) => (
          <button
            key={index}
            className="nav-item"
            onClick={() => handleToolClick(item.action)}
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-label">{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-divider">ACCOUNT</div>
      <nav className="sidebar-nav">
        <Link to="/profile" className="nav-item">
          <span className="nav-icon">👤</span>
          <span className="nav-label">Profile</span>
        </Link>
        <Link to="/settings" className="nav-item">
          <span className="nav-icon">⚙️</span>
          <span className="nav-label">Settings</span>
        </Link>
        <button className="nav-item" onClick={handleLogout}>
          <span className="nav-icon">🚪</span>
          <span className="nav-label">Log Out</span>
        </button>
      </nav>

      <div className="sidebar-footer">
        <div className="storage-info">
          <span>Storage Usage</span>
          <div className="storage-bar">
            <div className="storage-fill" style={{ width: '25%' }}></div>
          </div>
          <span className="storage-text">2.45 GB of 10 GB used</span>
        </div>
        <button className="upgrade-btn">⬆ Upgrade Plan</button>
        <div className="help-section">
          <span>❓ Need Help?</span>
          <span className="help-link">Check our documentation</span>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;