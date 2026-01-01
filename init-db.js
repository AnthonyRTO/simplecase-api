const pool = require('./db');

async function initDatabase() {
  try {
    console.log('Creating tables...');

    // Create projects table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS projects (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        idea TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);
    console.log('Created projects table');

    // Create project_data table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS project_data (
        id SERIAL PRIMARY KEY,
        project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
        data JSONB,
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);
    console.log('Created project_data table');

    // Create index for faster lookups
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_project_data_project_id ON project_data(project_id)
    `);
    console.log('Created indexes');

    console.log('Database initialization complete!');
    process.exit(0);
  } catch (err) {
    console.error('Error initializing database:', err);
    process.exit(1);
  }
}

initDatabase();
