// client/src/services/api.js
import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5001/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle token expiration
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ============================================
// AUTH APIs
// ============================================
export const register = (data) => api.post('/auth/register', data);
export const login = (data) => api.post('/auth/login', data);
export const forgotPassword = (email) => api.post('/auth/forgot-password', { email });
export const resetPassword = (data) => api.post('/auth/reset-password', data);

// ============================================
// DOCUMENT APIs
// ============================================
export const getDocuments = () => api.get('/documents');
export const getDocument = (id) => api.get(`/documents/${id}`);
export const createDocument = (data) => api.post('/documents', data);
export const updateDocument = (id, data) => api.put(`/documents/${id}`, data);
export const deleteDocument = (id) => api.delete(`/documents/${id}`);
export const starDocument = (id) => api.post(`/documents/${id}/star`);
export const shareDocument = (id, data) => api.post(`/documents/${id}/share`, data);
export const getSharedDocuments = () => api.get('/documents/shared-with-me');

// ============================================
// TRASH APIs
// ============================================
export const getTrash = () => api.get('/documents/trash');
export const restoreDocument = (id) => api.post(`/documents/${id}/restore`);
export const deletePermanent = (id) => api.delete(`/documents/${id}/permanent`);
export const emptyTrash = () => api.delete('/documents/trash/empty');

// ============================================
// AI APIs
// ============================================
export const checkGrammar = (text) => api.post('/ai/grammar', { text });
export const improveWriting = (text, style = 'professional') => api.post('/ai/improve', { text, style });
export const summarizeText = (text, length = 'medium') => api.post('/ai/summarize', { text, length });
export const aiChat = (question, context) => api.post('/ai/chat', { question, context });
export const generateIdeas = (topic, count = 5) => api.post('/ai/ideas', { topic, count });
export const makeShorter = (text) => api.post('/ai/shorter', { text });

// ============================================
// PROFILE APIs
// ============================================
export const updateProfile = (data) => api.put('/users/profile', data);

export default api;