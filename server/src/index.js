// server/src/index.js

const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const http = require('http');
const { Server } = require('socket.io');
require('dotenv').config();

// Routes
const usersRoutes = require('./routes/users');
const authRoutes = require('./routes/auth');
const documentRoutes = require('./routes/documents');
const aiRoutes = require('./routes/ai');
const activityRoutes = require('./routes/activities');

// Real-time collaboration
const registerCollaboration = require('./sockets/collaboration');

const app = express();
const server = http.createServer(app);

app.set('etag', false);

const PORT = Number(process.env.PORT) || 5001;

// ============================================================
// DATABASE CONNECTION
// ============================================================

const db = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'write_wise',
    port: Number(process.env.DB_PORT) || 3306,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

app.locals.db = db;

// Test database connection
(async () => {
    try {
        const connection = await db.getConnection();

        await connection.query('SELECT 1');

        connection.release();

        console.log('✅ Database connected successfully!');
        console.log(
            `   Database: ${process.env.DB_NAME || 'write_wise'}`
        );
    } catch (error) {
        console.error('❌ Database connection failed!');
        console.error(`   ${error.message}`);
    }
})();

// ============================================================
// CORS
// ============================================================

const allowedOrigins = [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3001'
];

app.use(
    cors({
        origin: function (origin, callback) {
            // Allow requests without an origin
            // such as Postman or server-to-server requests.
            if (!origin) {
                return callback(null, true);
            }

            if (allowedOrigins.includes(origin)) {
                return callback(null, true);
            }

            return callback(
                new Error(`CORS blocked for origin: ${origin}`)
            );
        },
        credentials: true
    })
);

// ============================================================
// BODY PARSING
// ============================================================

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ============================================================
// SOCKET.IO
// ============================================================

const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        credentials: true
    },

    // Keep connections alive during collaboration.
    pingTimeout: 60000,
    pingInterval: 25000,

    // Prevent excessively large socket messages.
    maxHttpBufferSize: 10 * 1024 * 1024
});

// Make Socket.IO available to routes/controllers.
app.locals.io = io;

// Register ALL collaboration socket events.
// The actual real-time logic is inside:
// server/src/sockets/collaboration.js
registerCollaboration(io);

console.log('📡 Socket.IO collaboration module registered');

// ============================================================
// API ROUTES
// ============================================================

app.use('/api/auth', authRoutes);

app.use('/api/documents', documentRoutes);

app.use('/api/ai', aiRoutes);

app.use('/api/activities', activityRoutes);

app.use('/api/users', usersRoutes);

// ============================================================
// HEALTH CHECK
// ============================================================

app.get('/api/health', async (req, res) => {
    try {
        await db.query('SELECT 1');

        res.status(200).json({
            status: 'OK',
            message: 'Server is running',
            database: 'connected',
            socket: 'enabled'
        });
    } catch (error) {
        res.status(503).json({
            status: 'ERROR',
            message: 'Server is running but database is unavailable',
            database: 'disconnected'
        });
    }
});

// ============================================================
// 404 HANDLER
// ============================================================

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Route not found: ${req.method} ${req.originalUrl}`
    });
});

// ============================================================
// GLOBAL ERROR HANDLER
// ============================================================

app.use((error, req, res, next) => {
    console.error('❌ Server error:', error);

    if (error.message && error.message.startsWith('CORS blocked')) {
        return res.status(403).json({
            success: false,
            message: error.message
        });
    }

    res.status(error.status || 500).json({
        success: false,
        message: error.message || 'Internal server error'
    });
});

// ============================================================
// START SERVER
// ============================================================

server.listen(PORT, () => {
    console.log('');
    console.log('============================================');
    console.log('        WRITEWISE SERVER STARTED');
    console.log('============================================');
    console.log(`🚀 Server: http://localhost:${PORT}`);
    console.log(`📡 Socket.IO: Enabled`);
    console.log(`🗄️  Database: ${process.env.DB_NAME || 'write_wise'}`);
    console.log('');
    console.log('📁 API endpoints:');
    console.log('   POST   /api/auth/register');
    console.log('   POST   /api/auth/login');
    console.log('   POST   /api/auth/forgot-password');
    console.log('   POST   /api/auth/reset-password');
    console.log('');
    console.log('   GET    /api/documents');
    console.log('   GET    /api/documents/:id');
    console.log('   POST   /api/documents');
    console.log('   PUT    /api/documents/:id');
    console.log('   DELETE /api/documents/:id');
    console.log('   POST   /api/documents/:id/star');
    console.log('   POST   /api/documents/:id/share');
    console.log('   GET    /api/documents/trash');
    console.log('   POST   /api/documents/:id/restore');
    console.log('   DELETE /api/documents/:id/permanent');
    console.log('   DELETE /api/documents/trash/empty');
    console.log('');
    console.log('   POST   /api/ai/grammar');
    console.log('   POST   /api/ai/improve');
    console.log('   POST   /api/ai/summarize');
    console.log('   POST   /api/ai/chat');
    console.log('   POST   /api/ai/ideas');
    console.log('   POST   /api/ai/shorter');
    console.log('');
    console.log('   GET    /api/activities/recent');
    console.log('');
    console.log('============================================');
    console.log('✅ Ready for requests');
    console.log('============================================');
    console.log('');
});

// ============================================================
// GRACEFUL SHUTDOWN
// ============================================================

const shutdown = async (signal) => {
    console.log('');
    console.log(`🛑 ${signal} received. Shutting down...`);

    try {
        await new Promise((resolve) => {
            io.close(() => {
                console.log('📡 Socket.IO closed');
                resolve();
            });
        });

        await db.end();

        console.log('🗄️  Database pool closed');
        console.log('✅ Server shutdown complete');

        process.exit(0);
    } catch (error) {
        console.error('❌ Shutdown error:', error);
        process.exit(1);
    }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));