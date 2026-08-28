import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './LandingPage.css';

const LandingPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const { login } = useAuth();
  const navigate = useNavigate();

  const features = [
    {
      icon: '⭐',
      title: 'AI-Powered Writing',
      description: 'Smart suggestions, grammar correction, and intelligent rewriting.'
    },
    {
      icon: '👥',
      title: 'Real-Time Collaboration',
      description: 'Work together with your team in real-time with live sync.'
    },
    {
      icon: '🛡️',
      title: 'Secure & Private',
      description: 'Your documents are encrypted and protected with enterprise-grade security.'
    }
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await login(email, password);
    
    if (result.success) {
      navigate('/dashboard');
    } else {
      setError(result.error || 'Invalid email or password');
    }
    setLoading(false);
  };

  return (
    <div className="landing-page">
      <div className="landing-container">
        {/* Left Panel - Branding Section */}
        <div className="branding-panel">
          <div className="branding-content">
            <div className="logo">
              <span className="logo-icon">✍️</span>
              <span className="logo-text">WriteWise</span>
            </div>

            <div className="branding-hero">
              <h1>
                Write.<br />
                Collaborate.<br />
                <span className="highlight-text">Create with AI.</span>
              </h1>
              <p className="branding-subtitle">
                Start your smart writing journey today.
              </p>
            </div>

            <div className="branding-illustration">
              <div className="illustration-wrapper">
                <div className="illustration-dots">
                  <span className="dot purple"></span>
                  <span className="dot blue"></span>
                  <span className="dot gray"></span>
                </div>
                <div className="illustration-lines">
                  <div className="line full"></div>
                  <div className="line full"></div>
                  <div className="line medium"></div>
                  <div className="line highlight"></div>
                  <div className="line full"></div>
                  <div className="line short"></div>
                </div>
                <div className="illustration-footer">
                  <span className="ai-badge">🤖 AI Assistant</span>
                  <span className="collab-badge">👥 3 collaborators</span>
                </div>
              </div>
            </div>

            <div className="feature-cards">
              {features.map((feature, index) => (
                <div className="feature-card" key={index}>
                  <div className="feature-icon-wrapper">
                    <span className="feature-icon">{feature.icon}</span>
                  </div>
                  <h4 className="feature-title">{feature.title}</h4>
                  <p className="feature-description">{feature.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Decorative Elements */}
          <div className="decorative-circle circle-1"></div>
          <div className="decorative-circle circle-2"></div>
          <div className="decorative-dots"></div>
        </div>

        {/* Right Panel - Auth Form */}
        <div className="auth-panel">
          <div className="auth-card">
            <div className="auth-card-header">
              <h2>Welcome Back</h2>
              <p>Sign in to continue writing</p>
            </div>

            {error && (
              <div className="auth-alert auth-alert-error" style={{ marginBottom: '16px' }}>
                <span className="alert-icon">⚠️</span>
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="auth-form">
              <div className="form-group">
                <label>Email Address</label>
                <div className="input-wrapper">
                  <span className="input-icon">✉</span>
                  <input
                    type="email"
                    placeholder="Enter your email"
                    className="form-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Password</label>
                <div className="input-wrapper">
                  <span className="input-icon">🔒</span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    className="form-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>

              <div className="form-options">
                <label className="checkbox-label">
                  <input type="checkbox" />
                  <span>Remember me</span>
                </label>
                <Link to="/forgot-password" className="forgot-link">
                  Forgot password?
                </Link>
              </div>

              <button type="submit" className="btn-primary btn-full" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
              </button>

              <div className="auth-divider">
                <span className="divider-line"></span>
                <span className="divider-text">or continue with</span>
                <span className="divider-line"></span>
              </div>

              <div className="social-login">
                <button type="button" className="social-btn google">
                  <svg width="18" height="18" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                  </svg>
                  Google
                </button>
                <button type="button" className="social-btn microsoft">
                  <svg width="18" height="18" viewBox="0 0 24 24">
                    <rect x="2" y="2" width="9" height="9" fill="#F25022"/>
                    <rect x="13" y="2" width="9" height="9" fill="#7FBA00"/>
                    <rect x="2" y="13" width="9" height="9" fill="#00A4EF"/>
                    <rect x="13" y="13" width="9" height="9" fill="#FFB900"/>
                  </svg>
                  Microsoft
                </button>
              </div>

              <div className="auth-footer">
                Don't have an account? <Link to="/register">Sign up</Link>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LandingPage;