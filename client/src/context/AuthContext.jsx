// client/src/context/AuthContext.jsx

import React, { createContext, useState, useContext, useEffect } from 'react';
import { login as loginApi, register as registerApi } from '../services/api';

const AuthContext = createContext();
export const useAuth = () => useContext(AuthContext);

// ✅ Generate a unique tab ID
const TAB_ID = Math.random().toString(36).substring(7);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    const activeTab = localStorage.getItem('activeTab');
    
    // ✅ Only load user if this tab is the "active" one
    if (token && userData && activeTab === TAB_ID) {
      try {
        setUser(JSON.parse(userData));
      } catch {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('activeTab');
      }
    } else if (token && userData) {
      // ✅ Another tab logged in, but we can still read the data
      try {
        setUser(JSON.parse(userData));
      } catch {
        // Handle error
      }
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    try {
      setError(null);
      const response = await loginApi({ email, password });
      const { token, user } = response.data;
      
      const userData = {
        id: user.id,
        username: user.username,
        email: user.email
      };
      
      // ✅ Store with tab ID
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(userData));
      localStorage.setItem('activeTab', TAB_ID);
      setUser(userData);
      return { success: true, user: userData };
    } catch (error) {
      const message = error.response?.data?.error || 'Login failed';
      setError(message);
      return { success: false, error: message };
    }
  };

  const register = async (username, email, password) => {
    try {
      setError(null);
      const response = await registerApi({ username, email, password });
      const { token, user } = response.data;
      
      const userData = {
        id: user.id,
        username: user.username,
        email: user.email
      };
      
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(userData));
      localStorage.setItem('activeTab', TAB_ID);
      setUser(userData);
      return { success: true, user: userData };
    } catch (error) {
      const message = error.response?.data?.error || 'Registration failed';
      setError(message);
      return { success: false, error: message };
    }
  };

  const logout = () => {
    // ✅ Only remove token if this tab is the active one
    if (localStorage.getItem('activeTab') === TAB_ID) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('activeTab');
    }
    setUser(null);
  };

  const value = {
    user,
    loading,
    error,
    login,
    register,
    logout,
    isAuthenticated: !!user
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};