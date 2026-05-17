const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Initialize SQLite Database
const db = new sqlite3.Database('./database.sqlite', (err) => {
    if (err) {
        console.error("Error opening database " + err.message);
    } else {
        console.log("Connected to the SQLite database.");
        
        // Create Visits Table
        db.run(`CREATE TABLE IF NOT EXISTS visits (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            count INTEGER DEFAULT 0
        )`, (err) => {
            if (!err) {
                // Ensure there is at least one row
                db.get(`SELECT count FROM visits WHERE id = 1`, (err, row) => {
                    if (!row) {
                        db.run(`INSERT INTO visits (id, count) VALUES (1, 0)`);
                    }
                });
            }
        });

        // Create Contacts Table
        db.run(`CREATE TABLE IF NOT EXISTS contacts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            phone TEXT,
            type TEXT,
            info TEXT,
            address TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);
    }
});

// API Routes

// 1. Track Visit
app.get('/api/visit', (req, res) => {
    db.run(`UPDATE visits SET count = count + 1 WHERE id = 1`, function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        db.get(`SELECT count FROM visits WHERE id = 1`, (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, visits: row ? row.count : 0 });
        });
    });
});

// 2. Submit Contact
app.post('/api/contact', (req, res) => {
    const { name, phone, type, info, address } = req.body;
    
    if (!name || !phone || !address) {
        return res.status(400).json({ error: "Missing required fields" });
    }

    const stmt = db.prepare(`INSERT INTO contacts (name, phone, type, info, address) VALUES (?, ?, ?, ?, ?)`);
    stmt.run([name, phone, type, info, address], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ success: true, message: "Contact saved successfully", id: this.lastID });
    });
});

// 3. Get Stats for Admin
app.get('/api/stats', (req, res) => {
    let stats = { visits: 0, contactsCount: 0 };
    
    db.get(`SELECT count FROM visits WHERE id = 1`, (err, row) => {
        if (row) stats.visits = row.count;
        
        db.get(`SELECT COUNT(*) as count FROM contacts`, (err, row2) => {
            if (row2) stats.contactsCount = row2.count;
            res.json(stats);
        });
    });
});

// 4. Get all contacts for Admin
app.get('/api/contacts', (req, res) => {
    db.all(`SELECT * FROM contacts ORDER BY created_at DESC`, [], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
