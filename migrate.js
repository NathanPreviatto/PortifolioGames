const sqlite3 = require('sqlite3').verbose();

console.log('🔄 Iniciando migração do banco de dados...\n');

const db = new sqlite3.Database('./gameportfolio.db', (err) => {
  if (err) {
    console.error('❌ Erro ao conectar no banco:', err);
    process.exit(1);
  }
  console.log('✅ Conectado ao banco de dados\n');
});

function runQuery(query, params = []) {
  return new Promise((resolve, reject) => {
    db.run(query, params, function(err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

function columnExists(table, column) {
  return new Promise((resolve, reject) => {
    db.all(`PRAGMA table_info(${table})`, [], (err, rows) => {
      if (err) reject(err);
      else resolve(rows.some(row => row.name === column));
    });
  });
}

async function migrate() {
  try {
    console.log('📋 Verificando estrutura atual do banco...\n');

    // Migração da tabela USERS
    console.log('👤 Migrando tabela USERS...');
    if (!(await columnExists('users', 'dark_mode'))) {
      await runQuery('ALTER TABLE users ADD COLUMN dark_mode INTEGER DEFAULT 0');
      console.log('  ✅ Coluna dark_mode adicionada');
    } else {
      console.log('  ⏭️  Coluna dark_mode já existe');
    }

    // Migração da tabela GAMES
    console.log('\n🎮 Migrando tabela GAMES...');
    const gameMigrations = [
      { column: 'tags', type: 'TEXT', default: null },
      { column: 'category', type: 'TEXT', default: null },
      { column: 'is_public', type: 'INTEGER', default: 1 },
      // Removido CURRENT_TIMESTAMP como default para evitar SQLITE_ERROR
      { column: 'last_updated', type: 'DATETIME', default: null }
    ];

    for (const migration of gameMigrations) {
      if (!(await columnExists('games', migration.column))) {
        const query = `ALTER TABLE games ADD COLUMN ${migration.column} ${migration.type} ${migration.default !== null ? `DEFAULT ${migration.default}` : ''}`;
        await runQuery(query);
        console.log(`  ✅ Coluna ${migration.column} adicionada`);
      } else {
        console.log(`  ⏭️  Coluna ${migration.column} já existe`);
      }
    }

    // Criar novas tabelas
    console.log('\n📝 Criando novas tabelas...');

    await runQuery(`CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`);
    console.log('  ✅ Tabela comments verificada/criada');

    await runQuery(`CREATE TABLE IF NOT EXISTS activity_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`);
    console.log('  ✅ Tabela activity_log verificada/criada');

    await runQuery(`CREATE TABLE IF NOT EXISTS milestones (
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
    console.log('  ✅ Tabela milestones verificada/criada');

    // Atualizar dados existentes
    console.log('\n🔄 Atualizando dados para consistência...');
    
    await runQuery(`UPDATE games SET is_public = 1 WHERE is_public IS NULL`);
    console.log('  ✅ Jogos marcados como públicos');

    // Agora preenchemos o last_updated manualmente para registros antigos
    await runQuery(`UPDATE games SET last_updated = CURRENT_TIMESTAMP WHERE last_updated IS NULL`);
    console.log('  ✅ Datas de atualização inicializadas');

    console.log('\n✅ MIGRAÇÃO CONCLUÍDA COM SUCESSO! 🎉\n');

  } catch (error) {
    console.error('\n❌ ERRO NA MIGRAÇÃO:', error.message);
    process.exit(1);
  } finally {
    db.close();
  }
}

migrate();