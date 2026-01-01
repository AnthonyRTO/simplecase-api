const express = require('express');
const cors = require('cors');
const pool = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

// CORS - allow simplecase.ca and localhost for development
const allowedOrigins = [
  'https://simplecase.ca',
  'https://www.simplecase.ca',
  'http://localhost:3000',
  'http://127.0.0.1:5500'
];

app.use(cors({
  origin: function(origin, callback) {
    // Allow requests with no origin (mobile apps, curl, etc)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, true); // Allow all for now during development
  },
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Get all projects (list view)
app.get('/api/projects', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, idea, created_at FROM projects ORDER BY created_at DESC'
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching projects:', err);
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

// Get single project with full data
app.get('/api/projects/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Get project metadata
    const projectResult = await pool.query(
      'SELECT id, name, idea, created_at FROM projects WHERE id = $1',
      [id]
    );

    if (projectResult.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Get project data
    const dataResult = await pool.query(
      'SELECT data FROM project_data WHERE project_id = $1',
      [id]
    );

    const project = projectResult.rows[0];
    project.data = dataResult.rows.length > 0 ? dataResult.rows[0].data : null;

    res.json(project);
  } catch (err) {
    console.error('Error fetching project:', err);
    res.status(500).json({ error: 'Failed to fetch project' });
  }
});

// Create new project
app.post('/api/projects', async (req, res) => {
  try {
    const { name, idea, data } = req.body;

    // Insert project
    const projectResult = await pool.query(
      'INSERT INTO projects (name, idea, created_at, updated_at) VALUES ($1, $2, NOW(), NOW()) RETURNING id, name, idea, created_at',
      [name || 'Untitled Project', idea || '']
    );

    const project = projectResult.rows[0];

    // Insert project data if provided
    if (data) {
      await pool.query(
        'INSERT INTO project_data (project_id, data, updated_at) VALUES ($1, $2, NOW())',
        [project.id, JSON.stringify(data)]
      );
    }

    res.status(201).json(project);
  } catch (err) {
    console.error('Error creating project:', err);
    res.status(500).json({ error: 'Failed to create project' });
  }
});

// Update project
app.put('/api/projects/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, idea, data } = req.body;

    // Update project metadata
    await pool.query(
      'UPDATE projects SET name = COALESCE($1, name), idea = COALESCE($2, idea), updated_at = NOW() WHERE id = $3',
      [name, idea, id]
    );

    // Update or insert project data
    if (data) {
      const existing = await pool.query(
        'SELECT id FROM project_data WHERE project_id = $1',
        [id]
      );

      if (existing.rows.length > 0) {
        await pool.query(
          'UPDATE project_data SET data = $1, updated_at = NOW() WHERE project_id = $2',
          [JSON.stringify(data), id]
        );
      } else {
        await pool.query(
          'INSERT INTO project_data (project_id, data, updated_at) VALUES ($1, $2, NOW())',
          [id, JSON.stringify(data)]
        );
      }
    }

    res.json({ success: true });
  } catch (err) {
    console.error('Error updating project:', err);
    res.status(500).json({ error: 'Failed to update project' });
  }
});

// Delete project
app.delete('/api/projects/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Delete project data first (foreign key)
    await pool.query('DELETE FROM project_data WHERE project_id = $1', [id]);

    // Delete project
    await pool.query('DELETE FROM projects WHERE id = $1', [id]);

    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting project:', err);
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

app.listen(PORT, () => {
  console.log(`SimpleCase API running on port ${PORT}`);
});
