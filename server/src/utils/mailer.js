// server/utils/mailer.js
//
// Complete email service for document sharing invitations.
// Supports:
// 1. Sending share invites to registered users
// 2. Sending share invites to unregistered users (with sign-up link)
// 3. Welcome emails for new users
// 4. Email verification (optional)

const nodemailer = require('nodemailer');

let transporter = null;

// ============================================
// TRANSPORTER CONFIGURATION
// ============================================

const getTransporter = () => {
  if (transporter) return transporter;

  // Check if SMTP is configured
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn(
      '⚠️ SMTP is not configured. Emails will be logged to console instead.\n' +
      '   To send real emails, set these environment variables:\n' +
      '   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM'
    );
    return null;
  }

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465, // true for port 465, false for 587/25
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    },
    // Optional: Add TLS settings for better security
    tls: {
      rejectUnauthorized: process.env.NODE_ENV === 'production'
    }
  });

  // Verify connection
  transporter.verify((error, success) => {
    if (error) {
      console.error('❌ SMTP connection error:', error.message);
    } else {
      console.log('✅ SMTP configured successfully! Ready to send emails.');
    }
  });

  return transporter;
};

// ============================================
// UTILITY FUNCTIONS
// ============================================

const escapeHtml = (str = '') =>
  String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

const getBaseUrl = () => {
  return (process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, '');
};

// ============================================
// SHARE INVITE EMAIL
// ============================================

/**
 * Sends a "so-and-so shared a document with you" email
 * This is the primary email for document sharing
 */
async function sendShareInviteEmail({ 
  to, 
  documentTitle, 
  inviterName, 
  documentId, 
  permission = 'editor', 
  needsAccount = false,
  message = '' // Optional personal message from the inviter
}) {
  const baseUrl = getBaseUrl();
  const redirectPath = `/editor/${documentId}`;
  
  // If the invitee doesn't have an account yet, send them to sign-up
  // with the document as where they land once they've registered
  const link = needsAccount
    ? `${baseUrl}/register?email=${encodeURIComponent(to)}&redirect=${encodeURIComponent(redirectPath)}`
    : `${baseUrl}${redirectPath}`;
  
  const safeTitle = escapeHtml(documentTitle || 'Untitled Document');
  const safeInviter = escapeHtml(inviterName || 'Someone');
  const safeMessage = message ? escapeHtml(message) : null;
  const canEdit = permission === 'editor';
  const ctaLabel = needsAccount ? 'Create your account' : 'Open document';
  const permissionText = canEdit ? 'edit' : 'view';

  const subject = `${safeInviter} shared "${safeTitle}" with you on WriteWise`;

  // HTML Email Template
  const html = `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document Share Invite</title>
    <style>
      body { 
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        margin: 0;
        padding: 0;
        background-color: #f5f7fa;
        color: #16172b;
      }
      .container {
        max-width: 520px;
        margin: 0 auto;
        padding: 40px 20px;
        background-color: #ffffff;
      }
      .header {
        text-align: center;
        padding: 20px 0 30px;
        border-bottom: 1px solid #e5e7eb;
      }
      .header h1 {
        margin: 0;
        font-size: 24px;
        background: linear-gradient(135deg, #6c4cf4, #4f46e5);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
      }
      .content {
        padding: 30px 0;
      }
      .greeting {
        font-size: 16px;
        margin-bottom: 20px;
        color: #374151;
      }
      .document-card {
        border: 1px solid #e5e7eb;
        border-radius: 12px;
        padding: 20px 24px;
        margin: 16px 0 24px;
        background: #fafafc;
        border-left: 4px solid #6c4cf4;
      }
      .document-title {
        font-size: 18px;
        font-weight: 600;
        color: #16172b;
        margin-bottom: 4px;
      }
      .document-permission {
        font-size: 13px;
        color: #6b7280;
      }
      .personal-message {
        background: #f8f9fb;
        border-radius: 8px;
        padding: 16px 20px;
        margin: 16px 0 24px;
        font-style: italic;
        color: #4b5563;
        border-left: 3px solid #9ca3af;
      }
      .cta-button {
        display: inline-block;
        background: #6c4cf4;
        color: #ffffff;
        text-decoration: none;
        padding: 12px 28px;
        border-radius: 8px;
        font-size: 15px;
        font-weight: 600;
        transition: background 0.2s;
        margin: 8px 0;
      }
      .cta-button:hover {
        background: #5a3cd4;
        text-decoration: none;
      }
      .footer {
        margin-top: 30px;
        padding-top: 20px;
        border-top: 1px solid #e5e7eb;
        font-size: 12px;
        color: #9ca3af;
        text-align: center;
      }
      .footer a {
        color: #6c4cf4;
        text-decoration: none;
      }
      .footer-links {
        margin-top: 8px;
        display: flex;
        justify-content: center;
        gap: 16px;
      }
      .footer-links a {
        color: #9ca3af;
        text-decoration: none;
        font-size: 12px;
      }
      .footer-links a:hover {
        color: #6c4cf4;
        text-decoration: underline;
      }
      @media only screen and (max-width: 480px) {
        .container { padding: 20px 16px; }
        .document-card { padding: 16px; }
      }
    </style>
  </head>
  <body>
    <div class="container">
      <!-- Header -->
      <div class="header">
        <h1>✍️ WriteWise</h1>
      </div>

      <!-- Content -->
      <div class="content">
        <p class="greeting">
          <strong>${safeInviter}</strong> invited you to ${permissionText} a document:
        </p>

        <div class="document-card">
          <div class="document-title">📄 ${safeTitle}</div>
          <div class="document-permission">
            ${canEdit ? '✏️ You have <strong>edit</strong> access' : '👁️ You have <strong>view</strong> access'}
          </div>
        </div>

        ${safeMessage ? `
        <div class="personal-message">
          <strong>Personal message from ${safeInviter}:</strong><br>
          "${safeMessage}"
        </div>
        ` : ''}

        ${needsAccount ? `
        <p style="font-size: 14px; color: #6b7280; margin-bottom: 16px;">
          You'll need to <strong>create a WriteWise account</strong> with this email address 
          (<strong>${escapeHtml(to)}</strong>) to open this document.
        </p>
        ` : ''}

        <div style="text-align: center; margin: 24px 0;">
          <a href="${link}" class="cta-button">
            ${ctaLabel} →
          </a>
        </div>

        <p style="font-size: 13px; color: #6b7280; text-align: center; margin-top: 12px;">
          This invitation is valid for 30 days.
        </p>
      </div>

      <!-- Footer -->
      <div class="footer">
        <p>
          You received this email because ${safeInviter} invited you to collaborate on WriteWise.
          <br>
          If you didn't expect this, you can safely ignore this email.
        </p>
        <div class="footer-links">
          <a href="${baseUrl}/privacy">Privacy Policy</a>
          <a href="${baseUrl}/terms">Terms of Service</a>
          <a href="${baseUrl}/help">Help Center</a>
        </div>
        <p style="margin-top: 12px;">
          © ${new Date().getFullYear()} WriteWise. All rights reserved.
        </p>
      </div>
    </div>
  </body>
  </html>
  `;

  // Plain text version for email clients that don't support HTML
  const text = `
  ${safeInviter} invited you to ${permissionText} "${documentTitle || 'Untitled Document'}" on WriteWise.

  ${canEdit ? '✏️ You have edit access' : '👁️ You have view access'}
  
  ${safeMessage ? `Personal message: "${safeMessage}"` : ''}
  
  ${needsAccount ? `You need to create a WriteWise account with ${to} to open this document.` : ''}
  
  Open the document here:
  ${link}
  
  This invitation is valid for 30 days.
  
  ---
  WriteWise - AI-Powered Collaborative Writing Platform
  ${getBaseUrl()}
  `;

  // ============================================
  // SEND THE EMAIL
  // ============================================

  const mail = getTransporter();
  if (!mail) {
    // No SMTP configured - log the email (useful for development)
    console.log('✉️  [DEV MODE - email not sent]');
    console.log(`   To: ${to}`);
    console.log(`   Subject: ${subject}`);
    console.log(`   Link: ${link}`);
    console.log(`   ---`);
    return { 
      sent: false, 
      devMode: true, 
      link,
      message: 'Email logged to console (SMTP not configured)'
    };
  }

  try {
    await mail.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      text,
      html,
      // Optional: Add tracking headers
      headers: {
        'X-WriteWise-Type': 'share-invite',
        'X-Document-ID': documentId
      }
    });

    console.log(`✅ Share invite email sent to ${to}`);
    return { sent: true, devMode: false, link };
    
  } catch (error) {
    console.error('❌ Failed to send email:', error.message);
    return { 
      sent: false, 
      devMode: false, 
      error: error.message,
      link
    };
  }
}

// ============================================
// OTHER EMAIL TEMPLATES (Optional)
// ============================================

/**
 * Welcome email for new users
 */
async function sendWelcomeEmail({ to, username }) {
  const baseUrl = getBaseUrl();
  const safeUsername = escapeHtml(username || 'User');

  const subject = `Welcome to WriteWise, ${safeUsername}! 🎉`;

  const html = `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Welcome to WriteWise</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 0; background-color: #f5f7fa; color: #16172b; }
      .container { max-width: 520px; margin: 0 auto; padding: 40px 20px; background-color: #ffffff; }
      .header { text-align: center; padding: 20px 0 30px; border-bottom: 1px solid #e5e7eb; }
      .header h1 { margin: 0; font-size: 24px; background: linear-gradient(135deg, #6c4cf4, #4f46e5); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }
      .content { padding: 30px 0; }
      .feature-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 20px 0; }
      .feature { background: #fafafc; border: 1px solid #e5e7eb; border-radius: 8px; padding: 14px; text-align: center; }
      .feature-icon { font-size: 24px; display: block; margin-bottom: 6px; }
      .feature-title { font-weight: 600; font-size: 13px; }
      .cta-button { display: inline-block; background: #6c4cf4; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-size: 15px; font-weight: 600; }
      .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 12px; color: #9ca3af; text-align: center; }
      @media only screen and (max-width: 480px) { .container { padding: 20px 16px; } .feature-grid { grid-template-columns: 1fr; } }
    </style>
  </head>
  <body>
    <div class="container">
      <div class="header">
        <h1>✍️ WriteWise</h1>
      </div>
      <div class="content">
        <h2>Welcome to WriteWise, ${safeUsername}! 👋</h2>
        <p>You're now part of the AI-powered writing platform. Here's what you can do:</p>
        <div class="feature-grid">
          <div class="feature">
            <span class="feature-icon">📝</span>
            <span class="feature-title">Write documents</span>
          </div>
          <div class="feature">
            <span class="feature-icon">🤖</span>
            <span class="feature-title">AI assistance</span>
          </div>
          <div class="feature">
            <span class="feature-icon">👥</span>
            <span class="feature-title">Collaborate</span>
          </div>
          <div class="feature">
            <span class="feature-icon">🔒</span>
            <span class="feature-title">Secure storage</span>
          </div>
        </div>
        <div style="text-align: center; margin: 24px 0;">
          <a href="${baseUrl}/dashboard" class="cta-button">Get Started →</a>
        </div>
      </div>
      <div class="footer">
        <p>© ${new Date().getFullYear()} WriteWise. All rights reserved.</p>
      </div>
    </div>
  </body>
  </html>
  `;

  const mail = getTransporter();
  if (!mail) {
    console.log('✉️  [DEV MODE] Welcome email for', to);
    return { sent: false, devMode: true };
  }

  try {
    await mail.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      html
    });
    console.log(`✅ Welcome email sent to ${to}`);
    return { sent: true, devMode: false };
  } catch (error) {
    console.error('❌ Failed to send welcome email:', error.message);
    return { sent: false, error: error.message };
  }
}

// ============================================
// EXPORTS
// ============================================

module.exports = {
  sendShareInviteEmail,
  sendWelcomeEmail,
  getTransporter // For testing purposes
};