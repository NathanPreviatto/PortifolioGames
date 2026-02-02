const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const path = require('path');
const multer = require('multer');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this-in-production';

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error('Only image files are allowed!'));
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.use('/uploads', express.static(uploadsDir));

// Database setup
const db = new sqlite3.Database('./gameportfolio.db', (err) => {
  if (err) {
    console.error('Error opening database:', err);
  } else {
    console.log('Connected to SQLite database');
    initDatabase();
  }
});

// Initialize database tables
function initDatabase() {
  db.serialize(() => {
    // Users table
    db.run(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      is_admin INTEGER DEFAULT 0,
      dark_mode INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Games table (enhanced)
    db.run(`CREATE TABLE IF NOT EXISTS games (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      status TEXT,
      completion INTEGER DEFAULT 0,
      play_time INTEGER DEFAULT 0,
      technologies TEXT,
      tags TEXT,
      category TEXT,
      image_url TEXT,
      github_url TEXT,
      demo_url TEXT,
      is_public INTEGER DEFAULT 1,
      last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Comments/Notes table
    db.run(`CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`);

    // Activity Log table
    db.run(`CREATE TABLE IF NOT EXISTS activity_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`);

    // Milestones table
    db.run(`CREATE TABLE IF NOT EXISTS milestones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      target_date DATE,
      completed INTEGER DEFAULT 0,
      completed_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
    )`);

    // Create default admin user
    const defaultPassword = bcrypt.hashSync('admin123', 10);
    db.run(`INSERT OR IGNORE INTO users (username, password, is_admin) VALUES (?, ?, ?)`, 
      ['admin', defaultPassword, 1]);

    // Add sample games ONLY if table is empty
    db.get('SELECT COUNT(*) as count FROM games', [], (err, row) => {
      if (err) {
        console.error('Error checking games table:', err);
        return;
      }

      if (row.count === 0) {
        console.log('Games table is empty, inserting sample games...');
        
        const sampleGames = [
          {
            title: 'RPG Adventure',
            description: 'Um jogo de RPG com sistema de combate turn-based e exploração de mundo aberto',
            status: 'Em Desenvolvimento',
            completion: 65,
            play_time: 120,
            technologies: 'Unity, C#, Blender',
            tags: 'RPG, 3D, Multiplayer',
            category: 'Game',
            image_url: 'https://via.placeholder.com/400x300/4a5568/ffffff?text=RPG+Adventure',
            github_url: 'https://github.com/user/rpg-adventure',
            demo_url: '',
            is_public: 1
          },
          {
            title: 'Puzzle Mania',
            description: 'Jogo de quebra-cabeças com mecânicas inovadoras e mais de 100 níveis',
            status: 'Concluído',
            completion: 100,
            play_time: 80,
            technologies: 'JavaScript, HTML5, Canvas',
            tags: 'Puzzle, Casual, Web',
            category: 'Web',
            image_url: 'https://via.placeholder.com/400x300/10b981/ffffff?text=Puzzle+Mania',
            github_url: 'https://github.com/user/puzzle-mania',
            demo_url: 'https://demo.puzzle-mania.com',
            is_public: 1
          },
          {
            title: 'Space Shooter',
            description: 'Shoot em up espacial com power-ups e chefes épicos',
            status: 'Em Desenvolvimento',
            completion: 40,
            play_time: 45,
            technologies: 'Godot, GDScript',
            tags: 'Shooter, 2D, Arcade',
            category: 'Game',
            image_url: 'https://via.placeholder.com/400x300/8b5cf6/ffffff?text=Space+Shooter',
            github_url: 'https://github.com/user/space-shooter',
            demo_url: '',
            is_public: 1
          },
          {
            title: 'Tower Defense Pro',
            description: 'Estratégia de defesa de torre com múltiplos mapas e torres customizáveis',
            status: 'Pausado',
            completion: 30,
            play_time: 60,
            technologies: 'React, Three.js',
            tags: 'Strategy, 3D, Web',
            category: 'Web',
            image_url: 'https://via.placeholder.com/400x300/ef4444/ffffff?text=Tower+Defense',
            github_url: 'https://github.com/user/tower-defense',
            demo_url: '',
            is_public: 0
          },
          {
            title: 'Card Battle Arena',
            description: 'Jogo de cartas estratégico com multiplayer online',
            status: 'Planejamento',
            completion: 15,
            play_time: 20,
            technologies: 'Node.js, Socket.io, Vue.js',
            tags: 'Card Game, Multiplayer, Strategy',
            category: 'Web',
            image_url: 'https://via.placeholder.com/400x300/f59e0b/ffffff?text=Card+Battle',
            github_url: 'https://github.com/user/card-battle',
            demo_url: '',
            is_public: 1
          },
          {
            title: 'Platformer Master',
            description: 'Plataforma 2D com física avançada e level design criativo',
            status: 'Concluído',
            completion: 100,
            play_time: 150,
            technologies: 'Phaser, TypeScript',
            tags: 'Platformer, 2D, Pixel Art',
            category: 'Game',
            image_url: 'https://via.placeholder.com/400x300/06b6d4/ffffff?text=Platformer',
            github_url: 'https://github.com/user/platformer',
            demo_url: 'https://platformer.demo.com',
            is_public: 1
          }
        ];

        const insertStmt = db.prepare(`INSERT INTO games 
          (title, description, status, completion, play_time, technologies, tags, category, image_url, github_url, demo_url, is_public) 
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
        
        sampleGames.forEach(game => {
          insertStmt.run(
            game.title, game.description, game.status, game.completion, 
            game.play_time, game.technologies, game.tags, game.category,
            game.image_url, game.github_url, game.demo_url, game.is_public
          );
        });
        
        insertStmt.finalize();
        console.log('Sample games inserted successfully!');
      } else {
        console.log(`Games table already has ${row.count} games, skipping sample data.`);
      }
    });
  });
}

// Helper function to log activity
function logActivity(gameId, userId, action, description) {
  db.run(
    'INSERT INTO activity_log (game_id, user_id, action, description) VALUES (?, ?, ?, ?)',
    [gameId, userId, action, description]
  );
}

// Middleware to verify JWT token
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
}

// Middleware to verify admin permission
function requireAdmin(req, res, next) {
  if (!req.user.is_admin) {
    return res.status(403).json({ error: 'Admin permission required' });
  }
  next();
}

// ==================== AUTH ROUTES ====================

// Login
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;

  db.get('SELECT * FROM users WHERE username = ?', [username], async (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ 
      id: user.id, 
      username: user.username, 
      is_admin: user.is_admin 
    }, JWT_SECRET, { expiresIn: '24h' });
    
    res.json({ 
      token, 
      username: user.username, 
      is_admin: user.is_admin,
      dark_mode: user.dark_mode
    });
  });
});

// Register new user
app.post('/api/register', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    
    db.run(
      'INSERT INTO users (username, password, is_admin) VALUES (?, ?, ?)',
      [username, hashedPassword, 0],
      function(err) {
        if (err) {
          if (err.message.includes('UNIQUE')) {
            return res.status(409).json({ error: 'Username already exists' });
          }
          return res.status(500).json({ error: 'Database error' });
        }
        res.json({ message: 'User registered successfully', id: this.lastID });
      }
    );
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== USER ROUTES ====================

// Get all users (ADMIN ONLY)
app.get('/api/users', authenticateToken, requireAdmin, (req, res) => {
  db.all('SELECT id, username, is_admin, dark_mode, created_at FROM users ORDER BY created_at DESC', [], (err, users) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(users);
  });
});

// Update user preferences
app.put('/api/users/preferences', authenticateToken, (req, res) => {
  const { dark_mode } = req.body;
  
  db.run(
    'UPDATE users SET dark_mode = ? WHERE id = ?',
    [dark_mode ? 1 : 0, req.user.id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ message: 'Preferences updated successfully' });
    }
  );
});

// Delete user (ADMIN ONLY)
app.delete('/api/users/:id', authenticateToken, requireAdmin, (req, res) => {
  const userId = req.params.id;

  if (parseInt(userId) === req.user.id) {
    return res.status(400).json({ error: 'Cannot delete your own account' });
  }

  db.run('DELETE FROM users WHERE id = ?', [userId], function(err) {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ message: 'User deleted successfully' });
  });
});

// ==================== GAMES ROUTES ====================

// Get all games with filters
app.get('/api/games', authenticateToken, (req, res) => {
  const { status, category, search, sort, public_only } = req.query;
  
  let query = 'SELECT * FROM games WHERE 1=1';
  const params = [];

  // Show only public games for non-admin users if public_only is set
  if (public_only === 'true' && !req.user.is_admin) {
    query += ' AND is_public = 1';
  }

  if (status) {
    query += ' AND status = ?';
    params.push(status);
  }

  if (category) {
    query += ' AND category = ?';
    params.push(category);
  }

  if (search) {
    query += ' AND (title LIKE ? OR description LIKE ? OR technologies LIKE ? OR tags LIKE ?)';
    const searchTerm = `%${search}%`;
    params.push(searchTerm, searchTerm, searchTerm, searchTerm);
  }

  // Sorting
  if (sort === 'completion_asc') {
    query += ' ORDER BY completion ASC';
  } else if (sort === 'completion_desc') {
    query += ' ORDER BY completion DESC';
  } else if (sort === 'time_asc') {
    query += ' ORDER BY play_time ASC';
  } else if (sort === 'time_desc') {
    query += ' ORDER BY play_time DESC';
  } else if (sort === 'updated') {
    query += ' ORDER BY updated_at DESC';
  } else {
    query += ' ORDER BY created_at DESC';
  }

  db.all(query, params, (err, games) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(games);
  });
});

// Get public games (no auth required)
app.get('/api/games/public/all', (req, res) => {
  db.all('SELECT * FROM games WHERE is_public = 1 ORDER BY created_at DESC', [], (err, games) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(games);
  });
});

// Get single game
app.get('/api/games/:id', authenticateToken, (req, res) => {
  db.get('SELECT * FROM games WHERE id = ?', [req.params.id], (err, game) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!game) {
      return res.status(404).json({ error: 'Game not found' });
    }
    res.json(game);
  });
});

// Create new game
app.post('/api/games', authenticateToken, requireAdmin, upload.single('image'), (req, res) => {
  const { title, description, status, completion, play_time, technologies, tags, category, github_url, demo_url, is_public } = req.body;
  
  let image_url = req.body.image_url || '';
  if (req.file) {
    image_url = `/uploads/${req.file.filename}`;
  }

  db.run(
    `INSERT INTO games (title, description, status, completion, play_time, technologies, tags, category, image_url, github_url, demo_url, is_public) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [title, description, status, completion, play_time, technologies, tags, category, image_url, github_url, demo_url, is_public || 1],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      logActivity(this.lastID, req.user.id, 'created', `Project "${title}" created`);
      res.json({ id: this.lastID, message: 'Game created successfully' });
    }
  );
});

// Update game
app.put('/api/games/:id', authenticateToken, requireAdmin, upload.single('image'), (req, res) => {
  const { title, description, status, completion, play_time, technologies, tags, category, github_url, demo_url, is_public } = req.body;
  
  // First, get the current game to preserve image_url if no new upload
  db.get('SELECT image_url FROM games WHERE id = ?', [req.params.id], (err, currentGame) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!currentGame) {
      return res.status(404).json({ error: 'Game not found' });
    }

    // Determine image_url: new upload > new URL > keep existing
    let image_url = currentGame.image_url;
    if (req.file) {
      image_url = `/uploads/${req.file.filename}`;
    } else if (req.body.image_url) {
      image_url = req.body.image_url;
    }

    db.run(
      `UPDATE games SET title = ?, description = ?, status = ?, completion = ?, play_time = ?, 
       technologies = ?, tags = ?, category = ?, image_url = ?, github_url = ?, demo_url = ?, is_public = ?, 
       updated_at = CURRENT_TIMESTAMP, last_updated = CURRENT_TIMESTAMP 
       WHERE id = ?`,
      [title, description, status, completion, play_time, technologies, tags, category, image_url, github_url, demo_url, is_public || 1, req.params.id],
      function(err) {
        if (err) {
          console.error('Update error:', err);
          return res.status(500).json({ error: 'Database error: ' + err.message });
        }
        if (this.changes === 0) {
          return res.status(404).json({ error: 'Game not found' });
        }
        logActivity(req.params.id, req.user.id, 'updated', `Project "${title}" updated`);
        res.json({ message: 'Game updated successfully' });
      }
    );
  });
});

// Delete game
app.delete('/api/games/:id', authenticateToken, requireAdmin, (req, res) => {
  db.run('DELETE FROM games WHERE id = ?', [req.params.id], function(err) {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Game not found' });
    }
    res.json({ message: 'Game deleted successfully' });
  });
});

// ==================== COMMENTS ROUTES ====================

// Get comments for a game
app.get('/api/games/:id/comments', authenticateToken, (req, res) => {
  db.all(
    `SELECT c.*, u.username FROM comments c 
     JOIN users u ON c.user_id = u.id 
     WHERE c.game_id = ? 
     ORDER BY c.created_at DESC`,
    [req.params.id],
    (err, comments) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json(comments);
    }
  );
});

// Add comment to a game
app.post('/api/games/:id/comments', authenticateToken, (req, res) => {
  const { content } = req.body;
  
  db.run(
    'INSERT INTO comments (game_id, user_id, content) VALUES (?, ?, ?)',
    [req.params.id, req.user.id, content],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ id: this.lastID, message: 'Comment added successfully' });
    }
  );
});

// Delete comment
app.delete('/api/comments/:id', authenticateToken, (req, res) => {
  db.run(
    'DELETE FROM comments WHERE id = ? AND user_id = ?',
    [req.params.id, req.user.id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      if (this.changes === 0) {
        return res.status(404).json({ error: 'Comment not found or unauthorized' });
      }
      res.json({ message: 'Comment deleted successfully' });
    }
  );
});

// ==================== MILESTONES ROUTES ====================

// Get milestones for a game
app.get('/api/games/:id/milestones', authenticateToken, (req, res) => {
  db.all(
    'SELECT * FROM milestones WHERE game_id = ? ORDER BY target_date ASC',
    [req.params.id],
    (err, milestones) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json(milestones);
    }
  );
});

// Create milestone
app.post('/api/games/:id/milestones', authenticateToken, requireAdmin, (req, res) => {
  const { title, description, target_date } = req.body;
  
  db.run(
    'INSERT INTO milestones (game_id, title, description, target_date) VALUES (?, ?, ?, ?)',
    [req.params.id, title, description, target_date],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ id: this.lastID, message: 'Milestone created successfully' });
    }
  );
});

// Toggle milestone completion
app.put('/api/milestones/:id/toggle', authenticateToken, requireAdmin, (req, res) => {
  db.run(
    `UPDATE milestones 
     SET completed = CASE WHEN completed = 0 THEN 1 ELSE 0 END,
         completed_at = CASE WHEN completed = 0 THEN CURRENT_TIMESTAMP ELSE NULL END
     WHERE id = ?`,
    [req.params.id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ message: 'Milestone updated successfully' });
    }
  );
});

// Delete milestone
app.delete('/api/milestones/:id', authenticateToken, requireAdmin, (req, res) => {
  db.run('DELETE FROM milestones WHERE id = ?', [req.params.id], function(err) {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json({ message: 'Milestone deleted successfully' });
  });
});

// ==================== ANALYTICS ROUTES ====================

// Get dashboard analytics
app.get('/api/analytics/dashboard', authenticateToken, (req, res) => {
  const analytics = {};

  // Get total stats
  db.get(`
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN completion = 100 THEN 1 ELSE 0 END) as completed,
      SUM(play_time) as total_hours,
      AVG(completion) as avg_completion
    FROM games
  `, [], (err, stats) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    
    analytics.stats = stats;

    // Get status breakdown
    db.all(`
      SELECT status, COUNT(*) as count
      FROM games
      GROUP BY status
    `, [], (err, statusData) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      analytics.statusBreakdown = statusData;

      // Get category breakdown
      db.all(`
        SELECT category, COUNT(*) as count
        FROM games
        GROUP BY category
      `, [], (err, categoryData) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }
        
        analytics.categoryBreakdown = categoryData;

        // Get recent activity
        db.all(`
          SELECT al.*, g.title as game_title, u.username
          FROM activity_log al
          JOIN games g ON al.game_id = g.id
          JOIN users u ON al.user_id = u.id
          ORDER BY al.created_at DESC
          LIMIT 10
        `, [], (err, activity) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }
          
          analytics.recentActivity = activity;
          res.json(analytics);
        });
      });
    });
  });
});

// Export data as JSON
app.get('/api/export/json', authenticateToken, requireAdmin, (req, res) => {
  db.all('SELECT * FROM games ORDER BY created_at DESC', [], (err, games) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename=portfolio-backup.json');
    res.json({
      exported_at: new Date().toISOString(),
      total_projects: games.length,
      projects: games
    });
  });
});

// Serve React app
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log('Default login - Username: admin, Password: admin123');
});
