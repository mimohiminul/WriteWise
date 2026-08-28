import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { forgotPassword as forgotPasswordApi } from '../services/api';
import './Auth.css';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    setLoading(true);

    try {
      await forgotPasswordApi(email);
      setMessage('Password reset instructions sent to your email');
      setEmail('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send reset email');
    }
    setLoading(false);
  };

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-card">
          <div className="auth-header">
            <Link to="/" className="auth-logo">
              ✍️ <span className="logo-highlight">WriteWise</span>
            </Link>
            <h2>Forgot Password</h2>
            <p>Enter your email to reset your password</p>
          </div>

          {error && (
            <div className="auth-alert auth-alert-error">
              <span className="alert-icon">⚠️</span>
              {error}
            </div>
          )}
          
          {message && (
            <div className="auth-alert auth-alert-success">
              <span className="alert-icon">✅</span>
              {message}
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form">
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <div className="input-wrapper">
                <span className="input-icon">✉</span>
                <input
                  type="email"
                  className="form-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={loading}
            >
              {loading ? (
                <span className="btn-loader">
                  <span className="spinner"></span>
                  Sending...
                </span>
              ) : (
                'Send Reset Instructions'
              )}
            </button>

            <div className="auth-footer">
              <Link to="/login">Back to Sign In</Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;