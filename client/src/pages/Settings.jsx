// client/src/pages/Settings.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Sidebar from '../components/Sidebar';
import './Settings.css';

const Settings = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [settings, setSettings] = useState({
    theme: 'light',
    language: 'en',
    emailNotifications: true,
    collaborationAlerts: true,
    commentAlerts: true,
    autoSave: true,
    fontSize: 'medium',
    sidebarCollapsed: false
  });
  
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  // Load settings from localStorage on mount
  useEffect(() => {
    const savedSettings = localStorage.getItem('writewise_settings');
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        setSettings(parsed);
        // Apply theme on load
        setTimeout(() => applyTheme(parsed.theme), 100);
      } catch (e) {
        console.error('Error loading settings:', e);
      }
    }
  }, []);

  // Apply theme to the entire app including editor
  const applyTheme = (theme) => {
    // Remove theme classes from all elements
    document.documentElement.classList.remove('light-mode', 'dark-mode');
    document.body.classList.remove('light-mode', 'dark-mode');
    
    // Remove from all potential containers
    document.querySelectorAll('.app-layout, .main-content, .editor-page, .document-page, .doc-editor-content, .editor-main, .editor-canvas').forEach(el => {
      el.classList.remove('dark-mode', 'light-mode');
    });
    
    if (theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      // Apply dark mode
      document.documentElement.classList.add('dark-mode');
      document.body.classList.add('dark-mode');
      
      // Apply to all containers
      document.querySelectorAll('.app-layout, .main-content, .editor-page, .document-page, .doc-editor-content, .editor-main, .editor-canvas').forEach(el => {
        el.classList.add('dark-mode');
      });
      
      // Force style on document pages
      document.querySelectorAll('.document-page').forEach(page => {
        page.style.backgroundColor = '#1a1a2e';
        page.style.color = '#ffffff';
        page.style.borderColor = '#2d2d44';
      });
      
      // Force style on editor content
      document.querySelectorAll('.doc-editor-content').forEach(el => {
        el.style.backgroundColor = '#1a1a2e';
        el.style.color = '#ffffff';
      });
      
      // Force style on editor main
      document.querySelectorAll('.editor-main').forEach(el => {
        el.style.backgroundColor = '#0a0a0f';
      });
      
      // Force style on editor canvas
      document.querySelectorAll('.editor-canvas').forEach(el => {
        el.style.backgroundColor = '#0a0a0f';
      });
      
    } else {
      // Apply light mode
      document.documentElement.classList.add('light-mode');
      document.body.classList.add('light-mode');
      
      document.querySelectorAll('.app-layout, .main-content, .editor-page, .document-page, .doc-editor-content, .editor-main, .editor-canvas').forEach(el => {
        el.classList.add('light-mode');
        el.classList.remove('dark-mode');
      });
      
      // Reset styles
      document.querySelectorAll('.document-page').forEach(page => {
        page.style.backgroundColor = '#ffffff';
        page.style.color = '#16172b';
        page.style.borderColor = '#e8e9ef';
      });
      
      document.querySelectorAll('.doc-editor-content').forEach(el => {
        el.style.backgroundColor = '#ffffff';
        el.style.color = '#16172b';
      });
      
      document.querySelectorAll('.editor-main').forEach(el => {
        el.style.backgroundColor = '#ffffff';
      });
      
      document.querySelectorAll('.editor-canvas').forEach(el => {
        el.style.backgroundColor = '#f8f9fb';
      });
    }
    
    // Save theme to localStorage
    localStorage.setItem('writewise_theme', theme);
  };

  const handleChange = (key, value) => {
    setSettings(prev => ({ ...prev, [key]: value }));
    
    // If theme changed, apply it immediately
    if (key === 'theme') {
      applyTheme(value);
    }
  };

  const saveSettings = () => {
    setSaving(true);
    localStorage.setItem('writewise_settings', JSON.stringify(settings));
    applyTheme(settings.theme);
    setSaving(false);
    setSaveMessage('Settings saved successfully!');
    setTimeout(() => setSaveMessage(''), 3000);
  };

  return (
    <div className="app-layout">
      <Sidebar />
      <div className="main-content settings-page">
        <div className="settings-header">
          <div className="settings-heading">
            <div className="settings-heading-icon">⚙️</div>
            <div>
              <h1>Settings</h1>
              <p className="settings-subtitle">Customize your WriteWise experience</p>
            </div>
          </div>
          <button 
            className="settings-save-btn"
            onClick={saveSettings}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>

        {saveMessage && (
          <div className="settings-save-message">{saveMessage}</div>
        )}

        <div className="settings-grid">
          {/* Appearance Section */}
          <div className="settings-section">
            <h2>🎨 Appearance</h2>
            <div className="setting-group">
              <label>Theme</label>
              <select 
                value={settings.theme} 
                onChange={(e) => handleChange('theme', e.target.value)}
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="system">System Default</option>
              </select>
              <span className="setting-description">Choose your preferred color theme</span>
            </div>

            <div className="setting-group">
              <label>Font Size</label>
              <select 
                value={settings.fontSize} 
                onChange={(e) => handleChange('fontSize', e.target.value)}
              >
                <option value="small">Small</option>
                <option value="medium">Medium</option>
                <option value="large">Large</option>
              </select>
              <span className="setting-description">Adjust the text size throughout the app</span>
            </div>

            <div className="setting-group">
              <label>Sidebar</label>
              <div className="toggle-group">
                <button 
                  className={`toggle-btn ${!settings.sidebarCollapsed ? 'active' : ''}`}
                  onClick={() => handleChange('sidebarCollapsed', false)}
                >
                  Expanded
                </button>
                <button 
                  className={`toggle-btn ${settings.sidebarCollapsed ? 'active' : ''}`}
                  onClick={() => handleChange('sidebarCollapsed', true)}
                >
                  Collapsed
                </button>
              </div>
              <span className="setting-description">Choose how the sidebar appears</span>
            </div>
          </div>

          {/* Language Section */}
          <div className="settings-section">
            <h2>🌐 Language</h2>
            <div className="setting-group">
              <label>App Language</label>
              <select 
                value={settings.language} 
                onChange={(e) => handleChange('language', e.target.value)}
              >
                <option value="en">English</option>
                <option value="bn">বাংলা</option>
                <option value="hi">हिन्दी</option>
                <option value="es">Español</option>
                <option value="fr">Français</option>
              </select>
              <span className="setting-description">Select your preferred language</span>
            </div>
          </div>

          {/* Notifications Section */}
          <div className="settings-section">
            <h2>🔔 Notifications</h2>
            <div className="setting-group">
              <label className="checkbox-label">
                <input 
                  type="checkbox" 
                  checked={settings.emailNotifications}
                  onChange={(e) => handleChange('emailNotifications', e.target.checked)}
                />
                Email Notifications
              </label>
              <span className="setting-description">Receive email updates about your documents</span>
            </div>

            <div className="setting-group">
              <label className="checkbox-label">
                <input 
                  type="checkbox" 
                  checked={settings.collaborationAlerts}
                  onChange={(e) => handleChange('collaborationAlerts', e.target.checked)}
                />
                Collaboration Alerts
              </label>
              <span className="setting-description">Get notified when someone collaborates on your documents</span>
            </div>

            <div className="setting-group">
              <label className="checkbox-label">
                <input 
                  type="checkbox" 
                  checked={settings.commentAlerts}
                  onChange={(e) => handleChange('commentAlerts', e.target.checked)}
                />
                Comment Alerts
              </label>
              <span className="setting-description">Receive notifications for new comments</span>
            </div>
          </div>

          {/* Editor Section */}
          <div className="settings-section">
            <h2>✍️ Editor</h2>
            <div className="setting-group">
              <label className="checkbox-label">
                <input 
                  type="checkbox" 
                  checked={settings.autoSave}
                  onChange={(e) => handleChange('autoSave', e.target.checked)}
                />
                Auto-Save
              </label>
              <span className="setting-description">Automatically save your documents as you type</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;