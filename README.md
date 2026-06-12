# Lumina - Local Media Gallery

Lumina is a premium, lightning-fast local photo and video gallery explorer. Built as a local web application, it allows you to scan any directory on your computer and view all images and videos in a gorgeous, modern, glassmorphic dashboard.

---

## Key Features

- **📂 Collapsible Folder Tree**: Automatically scans directories recursively and renders a nested, interactive folder tree in the sidebar.
- **✨ Autoplay on Hover**: Videos preview automatically in muted loop mode when you hover over cards, resetting instantly when the cursor leaves.
- **⚡ Performance Optimized**: Utilizes an `IntersectionObserver` infinite scrolling grid loader, allowing you to browse folders containing thousands of media files with no UI lag.
- **🔍 Real-Time Search & Sorting**: Filter items dynamically by media type (Photos/Videos), search by filename, or sort by size, modification date, and name.
- **🎛️ Dynamic Grid Zoom**: Adjust columns dynamically from a 2-column to an 8-column layout to fit your screen size and preferences.
- **🌓 Light & Dark Themes**: Fully supports dark mode (default) and light mode with a single toggle.
- **🖼️ Immersive Lightbox**:
  - Full-screen glassmorphic media modal.
  - Image scaling (Zoom In / Zoom Out) and 90-degree rotations.
  - Playable video preview with standard timeline control.
  - Play/Pause automated slideshow mode (3-second advance).
  - Expandable **File Details Drawer** showing real-time image resolution, file size, format, path, and date modified.
  - Full keyboard control (Arrows for navigation, Space to play/pause slideshow, Escape to close).
- **🔒 Secure Streaming**: The server ensures absolute path boundaries to prevent traversal attacks, and natively supports HTTP Range Requests for smooth, instant video seeking.

---

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v16+ recommended)

### Installation
1. Clone or download this repository to your local machine:
   ```bash
   cd /path/to/photoviwer
   ```
2. Install the necessary dependencies (Express and CORS):
   ```bash
   npm install
   ```

### Running the App
1. Start the local server:
   ```bash
   npm start
   ```
   *Note: Lumina will run on port `3000` by default. If port `3000` is currently in use, it will automatically increment and try `3001`, `3002`, etc.*

2. Open your web browser and navigate to:
   ```
   http://localhost:3000
   ```

3. In the **Local Directory** sidebar input, paste the absolute path to any folder on your computer that contains photos and videos (e.g., `/Users/username/Pictures` or `C:\Users\username\Pictures`) and click **Scan**.

---

## Project Directory Structure

```
├── package.json         # Project metadata, scripts, and dependencies
├── server.js            # Node.js Express server and recursive file APIs
├── README.md            # Project guide and documentation
└── public/              # Client-side web interface
    ├── index.html       # Gallery page layout structure
    ├── style.css        # Premium styling system, animations, and variables
    └── app.js           # Interactive state, API fetching, and lightbox controls
```

---

## Supported Formats

- **Photos**: `.jpg`, `.jpeg`, `.png`, `.gif`, `.webp`, `.svg`, `.bmp`
- **Videos**: `.mp4`, `.webm`, `.ogg`, `.mov`
