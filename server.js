const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();

// Enable CORS and serve static files from the 'public' directory
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

// Recursive function to scan a directory for media files
function scanDirectory(dirPath, rootPath = dirPath) {
  let filesList = [];
  let foldersList = [];

  try {
    const items = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const item of items) {
      // Skip hidden files and directories
      if (item.name.startsWith('.')) continue;

      const fullPath = path.join(dirPath, item.name);
      const relativePath = path.relative(rootPath, fullPath).replace(/\\/g, '/');

      if (item.isDirectory()) {
        foldersList.push(relativePath);
        const subResult = scanDirectory(fullPath, rootPath);
        filesList = filesList.concat(subResult.files);
        foldersList = foldersList.concat(subResult.folders);
      } else if (item.isFile()) {
        const ext = path.extname(item.name).toLowerCase();
        
        // Supported web-safe media extensions
        const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp'];
        const videoExtensions = ['.mp4', '.webm', '.ogg', '.mov'];

        let type = null;
        if (imageExtensions.includes(ext)) {
          type = 'image';
        } else if (videoExtensions.includes(ext)) {
          type = 'video';
        }

        if (type) {
          try {
            const stats = fs.statSync(fullPath);
            filesList.push({
              name: item.name,
              path: relativePath,
              size: stats.size,
              mtime: stats.mtimeMs,
              type: type,
              ext: ext
            });
          } catch (e) {
            console.error(`Failed to read stats for file: ${fullPath}`, e);
          }
        }
      }
    }
  } catch (e) {
    console.error(`Error reading directory: ${dirPath}`, e);
  }

  return { files: filesList, folders: foldersList };
}

// Endpoint to scan a local directory and return media assets and subfolders
app.get('/api/scan', (req, res) => {
  const { dir } = req.query;
  if (!dir) {
    return res.status(400).json({ error: 'Directory path parameter (dir) is required' });
  }

  const resolvedDir = path.resolve(dir);
  if (!fs.existsSync(resolvedDir)) {
    return res.status(404).json({ error: 'Directory does not exist' });
  }

  const stats = fs.statSync(resolvedDir);
  if (!stats.isDirectory()) {
    return res.status(400).json({ error: 'Provided path is not a directory' });
  }

  const result = scanDirectory(resolvedDir);
  res.json({
    root: resolvedDir.replace(/\\/g, '/'),
    files: result.files,
    folders: result.folders
  });
});

// Endpoint to stream media files securely
app.get('/api/media', (req, res) => {
  const { dir, file } = req.query;
  if (!dir || !file) {
    return res.status(400).json({ error: 'Parameters "dir" and "file" are required' });
  }

  const resolvedDir = path.resolve(dir);
  const resolvedFile = path.resolve(dir, file);

  // Security boundary check: prevent path traversal attacks
  if (!resolvedFile.startsWith(resolvedDir)) {
    return res.status(403).json({ error: 'Access denied: Path is out of bounds' });
  }

  if (!fs.existsSync(resolvedFile)) {
    return res.status(404).json({ error: 'File not found' });
  }

  const stats = fs.statSync(resolvedFile);
  if (!stats.isFile()) {
    return res.status(400).json({ error: 'Target is not a file' });
  }

  // Send file: express handles Range requests for media streaming by default
  res.sendFile(resolvedFile);
});

// Auto-port assignment starting at 3000
const DEFAULT_PORT = 3000;

function startServer(port) {
  const server = app.listen(port, () => {
    console.log(`Server is running at http://localhost:${port}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`Port ${port} is already in use. Retrying on port ${port + 1}...`);
      startServer(port + 1);
    } else {
      console.error('Server error encountered:', err);
    }
  });
}

startServer(DEFAULT_PORT);
