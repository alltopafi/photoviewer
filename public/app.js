// ==========================================================================
// Application State & Globals
// ==========================================================================
let scannedRoot = '';
let files = [];
let folders = [];

let activeFolder = ''; // Empty string means root / all files recursively
let filterType = 'all'; // 'all' | 'image' | 'video'
let sortOrder = 'mtime-desc'; // 'mtime-desc' | 'mtime-asc' | 'name-asc' | 'name-desc' | 'size-desc' | 'size-asc'
let searchQuery = '';

let recentDirs = [];
let filteredFilesList = []; // Subset of files currently matching criteria

// Lightbox variables
let lightboxActiveIndex = -1;
let slideshowInterval = null;
const slideshowSpeed = 3000;
let currentRotation = 0;
let currentZoom = 1.0;

// Pagination / Infinite scroll
let currentRenderIndex = 0;
const CHUNK_SIZE = 36; // Number of items loaded at once

// ==========================================================================
// App Initialization
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  initThemes();
  initRecentDirectories();
  initEventListeners();
  updateBreadcrumbs();
});

// Theme handling
function initThemes() {
  const savedTheme = localStorage.getItem('lumina-theme') || 'dark';
  document.body.setAttribute('data-theme', savedTheme);
}

function toggleTheme() {
  const currentTheme = document.body.getAttribute('data-theme');
  const newTheme = currentTheme === 'light' ? 'dark' : 'light';
  document.body.setAttribute('data-theme', newTheme);
  localStorage.setItem('lumina-theme', newTheme);
}

// Load recent directories from LocalStorage
function initRecentDirectories() {
  const saved = localStorage.getItem('lumina-recent-dirs');
  if (saved) {
    try {
      recentDirs = JSON.parse(saved);
      updateRecentDirsDropdown();
    } catch (e) {
      console.error('Failed to parse recent directories from cache', e);
    }
  }
}

function saveRecentDirectory(path) {
  if (!path) return;
  recentDirs = recentDirs.filter(d => d !== path); // Remove if exists
  recentDirs.unshift(path); // Add to front
  recentDirs = recentDirs.slice(0, 10); // Keep last 10
  localStorage.setItem('lumina-recent-dirs', JSON.stringify(recentDirs));
  updateRecentDirsDropdown();
}

function updateRecentDirsDropdown() {
  const select = document.getElementById('select-recent-dirs');
  // Clear all options except the placeholder
  select.innerHTML = '<option value="" disabled selected>Select a recent path...</option>';
  
  recentDirs.forEach(dir => {
    const opt = document.createElement('option');
    opt.value = dir;
    opt.innerText = dir;
    select.appendChild(opt);
  });
}

// ==========================================================================
// Event Listeners Registration
// ==========================================================================
function initEventListeners() {
  // Directory Scanning
  document.getElementById('btn-scan').addEventListener('click', () => {
    const input = document.getElementById('input-dir-path');
    scanDirectory(input.value.trim());
  });

  document.getElementById('input-dir-path').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      scanDirectory(e.target.value.trim());
    }
  });

  document.getElementById('select-recent-dirs').addEventListener('change', (e) => {
    const selectedPath = e.target.value;
    if (selectedPath) {
      document.getElementById('input-dir-path').value = selectedPath;
      scanDirectory(selectedPath);
    }
  });

  // Sidebar controls
  const sidebarToggle = document.getElementById('btn-sidebar-toggle');
  const sidebarClose = document.getElementById('btn-sidebar-close');
  const sidebar = document.getElementById('app-sidebar');

  sidebarToggle.addEventListener('click', () => {
    sidebar.classList.add('open');
  });

  sidebarClose.addEventListener('click', () => {
    sidebar.classList.remove('open');
  });

  // Filter Chips
  document.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', (e) => {
      document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
      const target = e.currentTarget;
      target.classList.add('active');
      filterType = target.dataset.filter;
      renderGallery();
    });
  });

  // Sorting
  document.getElementById('select-sort').addEventListener('change', (e) => {
    sortOrder = e.target.value;
    renderGallery();
  });

  // Search
  const searchInput = document.getElementById('input-search');
  const clearSearchBtn = document.getElementById('btn-clear-search');

  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value.trim();
    if (searchQuery) {
      clearSearchBtn.style.display = 'block';
    } else {
      clearSearchBtn.style.display = 'none';
    }
    renderGallery();
  });

  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.style.display = 'none';
    renderGallery();
  });

  // Grid Zoom / Sizing Slider
  const zoomSlider = document.getElementById('input-grid-zoom');
  const grid = document.getElementById('media-gallery-grid');
  
  zoomSlider.addEventListener('input', (e) => {
    const value = e.target.value;
    // Remove existing column classes
    grid.className = 'gallery-grid';
    grid.classList.add(`grid-cols-${value}`);
  });

  // Theme Toggle
  document.getElementById('btn-theme-toggle').addEventListener('click', toggleTheme);

  // Lightbox Close Events
  document.getElementById('btn-lightbox-close').addEventListener('click', closeLightbox);
  document.querySelector('.lightbox-backdrop').addEventListener('click', closeLightbox);

  // Lightbox Navigation Events
  document.getElementById('btn-lightbox-prev').addEventListener('click', (e) => {
    e.stopPropagation();
    stopSlideshow();
    navigateLightbox(-1);
  });

  document.getElementById('btn-lightbox-next').addEventListener('click', (e) => {
    e.stopPropagation();
    stopSlideshow();
    navigateLightbox(1);
  });

  // Lightbox Functionalities
  document.getElementById('btn-lightbox-rotate').addEventListener('click', rotateLightboxImage);
  document.getElementById('btn-lightbox-zoom-in').addEventListener('click', zoomLightboxImage.bind(null, 0.25));
  document.getElementById('btn-lightbox-zoom-out').addEventListener('click', zoomLightboxImage.bind(null, -0.25));
  document.getElementById('btn-lightbox-slideshow').addEventListener('click', toggleSlideshow);
  document.getElementById('btn-lightbox-info').addEventListener('click', toggleMetadataDrawer);
  document.getElementById('btn-close-drawer').addEventListener('click', toggleMetadataDrawer);

  // Keyboard navigation
  document.addEventListener('keydown', (e) => {
    const lightbox = document.getElementById('media-lightbox');
    if (lightbox.style.display === 'flex') {
      if (e.key === 'ArrowLeft') {
        stopSlideshow();
        navigateLightbox(-1);
      } else if (e.key === 'ArrowRight') {
        stopSlideshow();
        navigateLightbox(1);
      } else if (e.key === 'Escape') {
        closeLightbox();
      } else if (e.key === ' ') {
        e.preventDefault();
        toggleSlideshow();
      }
    }
  });
}

// ==========================================================================
// Directory Fetch / Scan
// ==========================================================================
async function scanDirectory(path) {
  if (!path) return;

  const btn = document.getElementById('btn-scan');
  const skeleton = document.getElementById('media-gallery-skeleton');
  const emptyState = document.getElementById('gallery-empty-state');
  const grid = document.getElementById('media-gallery-grid');
  
  // Update UI loading state
  btn.innerHTML = '<i class="bx bx-loader-alt bx-spin"></i> Scanning';
  btn.disabled = true;
  grid.style.display = 'none';
  emptyState.style.display = 'none';
  skeleton.style.display = 'grid';

  try {
    const response = await fetch(`/api/scan?dir=${encodeURIComponent(path)}`);
    if (!response.ok) {
      const errData = await response.json();
      throw new Error(errData.error || 'Failed to scan directory');
    }

    const data = await response.json();
    
    // Store data in state
    scannedRoot = data.root;
    files = data.files;
    folders = data.folders;
    activeFolder = ''; // Reset active directory filters on fresh scan

    // Save recent directory
    saveRecentDirectory(path);

    // Render components
    updateBreadcrumbs();
    renderFoldersTree();
    renderGallery();
  } catch (error) {
    console.error(error);
    alert(`Error scanning folder:\n${error.message}`);
    
    // Reset empty state
    scannedRoot = '';
    files = [];
    folders = [];
    renderFoldersTree();
    renderGallery();
  } finally {
    btn.innerHTML = '<i class="bx bx-refresh"></i> Scan';
    btn.disabled = false;
    skeleton.style.display = 'none';
    grid.style.display = 'grid';
  }
}

// ==========================================================================
// Folder Tree Builder
// ==========================================================================
function buildTreeStructure(flatFolders) {
  const tree = { name: 'Root', relativePath: '', children: {} };
  
  flatFolders.forEach(folder => {
    const parts = folder.split('/');
    let current = tree;
    let currentPath = '';
    
    parts.forEach(part => {
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      if (!current.children[part]) {
        current.children[part] = { name: part, relativePath: currentPath, children: {} };
      }
      current = current.children[part];
    });
  });
  
  return tree;
}

function renderFoldersTree() {
  const container = document.getElementById('folders-tree-root');
  container.innerHTML = '';

  if (folders.length === 0) {
    container.innerHTML = '<div class="empty-tree-message">No subfolders found.</div>';
    return;
  }

  // Add the virtual 'All Files' root node
  const allMediaNode = document.createElement('div');
  allMediaNode.className = 'tree-node';
  
  const allMediaRow = document.createElement('div');
  allMediaRow.className = 'tree-row';
  if (activeFolder === '') {
    allMediaRow.classList.add('active');
  }
  allMediaRow.innerHTML = `
    <i class="bx bx-chevron-right folder-arrow" style="visibility: hidden;"></i>
    <i class="bx bx-category-alt folder-icon"></i>
    <span class="folder-name">All Files (Root)</span>
  `;
  allMediaRow.addEventListener('click', () => {
    document.querySelectorAll('.tree-row').forEach(row => row.classList.remove('active'));
    allMediaRow.classList.add('active');
    activeFolder = '';
    updateBreadcrumbs();
    renderGallery();
  });
  
  allMediaNode.appendChild(allMediaRow);
  container.appendChild(allMediaNode);

  // Parse and build child trees recursively
  const tree = buildTreeStructure(folders);
  renderTreeNode(tree, container, 0);
}

function renderTreeNode(node, container, level = 0) {
  const keys = Object.keys(node.children).sort();
  if (keys.length === 0) return;

  const list = document.createElement('div');
  list.className = 'tree-children';
  
  // Initially, keep nested folders hidden unless they are ancestors of activeFolder
  if (level > 0) {
    list.style.display = 'none';
  }
  container.appendChild(list);

  keys.forEach(key => {
    const childNode = node.children[key];
    const hasChildren = Object.keys(childNode.children).length > 0;

    const nodeDiv = document.createElement('div');
    nodeDiv.className = 'tree-node';

    const rowDiv = document.createElement('div');
    rowDiv.className = 'tree-row';
    if (activeFolder === childNode.relativePath) {
      rowDiv.classList.add('active');
      // Highlight ancestors as well by keeping them open (expanding lists up the chain)
      expandAncestors(rowDiv);
    }
    
    // Style padding index based on level
    rowDiv.style.paddingLeft = `${12 + level * 8}px`;

    const arrowIcon = document.createElement('i');
    arrowIcon.className = 'bx bx-chevron-right folder-arrow';
    if (!hasChildren) {
      arrowIcon.style.visibility = 'hidden';
    }
    rowDiv.appendChild(arrowIcon);

    const folderIcon = document.createElement('i');
    folderIcon.className = 'bx bxs-folder folder-icon';
    rowDiv.appendChild(folderIcon);

    const nameSpan = document.createElement('span');
    nameSpan.className = 'folder-name';
    nameSpan.innerText = childNode.name;
    rowDiv.appendChild(nameSpan);

    nodeDiv.appendChild(rowDiv);
    list.appendChild(nodeDiv);

    // Recursion call for child elements
    renderTreeNode(childNode, nodeDiv, level + 1);

    // Node click action
    rowDiv.addEventListener('click', (e) => {
      e.stopPropagation();
      
      document.querySelectorAll('.tree-row').forEach(row => row.classList.remove('active'));
      rowDiv.classList.add('active');
      
      activeFolder = childNode.relativePath;
      updateBreadcrumbs();
      renderGallery();

      // Fold/Unfold tree lists
      if (hasChildren) {
        const childList = nodeDiv.querySelector('.tree-children');
        const isCurrentlyExpanded = rowDiv.classList.contains('expanded');
        
        if (isCurrentlyExpanded) {
          rowDiv.classList.remove('expanded');
          childList.style.display = 'none';
        } else {
          rowDiv.classList.add('expanded');
          childList.style.display = 'flex';
        }
      }
    });
  });
}

function expandAncestors(activeRow) {
  let parent = activeRow.parentElement;
  while (parent && parent.id !== 'folders-tree-root') {
    if (parent.classList.contains('tree-node')) {
      const parentRow = parent.querySelector('.tree-row');
      const childList = parent.querySelector('.tree-children');
      if (parentRow && childList) {
        parentRow.classList.add('expanded');
        childList.style.display = 'flex';
      }
    }
    parent = parent.parentElement;
  }
}

// ==========================================================================
// Breadcrumb Helper
// ==========================================================================
function updateBreadcrumbs() {
  const container = document.getElementById('gallery-breadcrumbs');
  container.innerHTML = '';

  const rootSpan = document.createElement('span');
  rootSpan.className = 'breadcrumb-item root-crumb';
  rootSpan.innerText = scannedRoot ? scannedRoot.split('/').pop() || 'Root' : 'Gallery';
  rootSpan.addEventListener('click', () => {
    activeFolder = '';
    // Select root node in the sidebar tree
    document.querySelectorAll('.tree-row').forEach(row => row.classList.remove('active'));
    const allRow = document.querySelector('.tree-row i.bx-category-alt')?.parentElement;
    if (allRow) allRow.classList.add('active');
    
    updateBreadcrumbs();
    renderGallery();
  });
  container.appendChild(rootSpan);

  if (activeFolder) {
    const parts = activeFolder.split('/');
    let cumulativePath = '';

    parts.forEach(part => {
      cumulativePath = cumulativePath ? `${cumulativePath}/${part}` : part;
      
      const separator = document.createElement('span');
      separator.className = 'breadcrumb-separator';
      separator.innerText = ' / ';
      container.appendChild(separator);

      const itemSpan = document.createElement('span');
      itemSpan.className = 'breadcrumb-item';
      itemSpan.innerText = part;
      
      const targetPath = cumulativePath;
      itemSpan.addEventListener('click', () => {
        activeFolder = targetPath;
        // Highlight in the tree structure
        document.querySelectorAll('.tree-row').forEach(row => {
          row.classList.remove('active');
          // Find matching path folder row
          const textSpan = row.querySelector('.folder-name');
          if (textSpan && textSpan.innerText === part && row.style.paddingLeft) {
            row.classList.add('active');
          }
        });

        updateBreadcrumbs();
        renderGallery();
      });
      container.appendChild(itemSpan);
    });
  }
}

// ==========================================================================
// Filter & Sort Logic
// ==========================================================================
function getFilteredAndSortedFiles() {
  if (!scannedRoot) return [];

  // Filter files
  let result = files.filter(file => {
    // Subfolder match recursively: file must startsWith activeFolder
    if (activeFolder !== '') {
      const isUnderFolder = file.path.startsWith(activeFolder + '/');
      if (!isUnderFolder) return false;
    }

    // Media filter match
    if (filterType !== 'all' && file.type !== filterType) {
      return false;
    }

    // Search query match
    if (searchQuery !== '') {
      const matchName = file.name.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchName) return false;
    }

    return true;
  });

  // Sort files
  result.sort((a, b) => {
    switch (sortOrder) {
      case 'mtime-desc':
        return b.mtime - a.mtime;
      case 'mtime-asc':
        return a.mtime - b.mtime;
      case 'name-asc':
        return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
      case 'name-desc':
        return b.name.localeCompare(a.name, undefined, { numeric: true, sensitivity: 'base' });
      case 'size-desc':
        return b.size - a.size;
      case 'size-asc':
        return a.size - b.size;
      default:
        return 0;
    }
  });

  return result;
}

// ==========================================================================
// Gallery Grid Rendering
// ==========================================================================
function renderGallery(append = false) {
  const grid = document.getElementById('media-gallery-grid');
  const emptyState = document.getElementById('gallery-empty-state');
  
  if (!append) {
    grid.innerHTML = '';
    currentRenderIndex = 0;
    filteredFilesList = getFilteredAndSortedFiles();
    updateStatsDisplay();
  }

  if (filteredFilesList.length === 0) {
    emptyState.style.display = 'flex';
    if (!scannedRoot) {
      document.getElementById('empty-state-title').innerText = "No Local Directory Loaded";
      document.getElementById('empty-state-desc').innerText = "Enter an absolute system path in the sidebar input and click Scan to begin exploring.";
    } else {
      document.getElementById('empty-state-title').innerText = "No Media Matches Filters";
      document.getElementById('empty-state-desc').innerText = "Try resetting your search, clearing subfolder filters, or changing active options.";
    }
    // Remove sentinel if any
    const oldSentinel = document.getElementById('gallery-sentinel');
    if (oldSentinel) oldSentinel.remove();
    return;
  }

  emptyState.style.display = 'none';

  // Slice files list into chunks for performance
  const nextChunk = filteredFilesList.slice(currentRenderIndex, currentRenderIndex + CHUNK_SIZE);
  
  nextChunk.forEach((file, index) => {
    const globalIndex = currentRenderIndex + index;
    const card = createMediaCard(file, globalIndex);
    grid.appendChild(card);
  });

  currentRenderIndex += nextChunk.length;

  // Setup infinite scroll sentinel
  setupSentinel(grid);
}

function setupSentinel(grid) {
  const oldSentinel = document.getElementById('gallery-sentinel');
  if (oldSentinel) oldSentinel.remove();

  if (currentRenderIndex < filteredFilesList.length) {
    const sentinel = document.createElement('div');
    sentinel.id = 'gallery-sentinel';
    sentinel.style.gridColumn = '1 / -1';
    sentinel.style.height = '60px';
    sentinel.style.display = 'flex';
    sentinel.style.alignItems = 'center';
    sentinel.style.justifyContent = 'center';
    sentinel.innerHTML = '<i class="bx bx-loader-alt bx-spin" style="font-size: 24px; color: var(--text-muted);"></i>';
    grid.appendChild(sentinel);

    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        observer.unobserve(sentinel);
        renderGallery(true);
      }
    }, {
      root: document.querySelector('.gallery-container'),
      rootMargin: '300px'
    });

    observer.observe(sentinel);
  }
}

// Media Card creator
function createMediaCard(file, globalIndex) {
  const card = document.createElement('div');
  card.className = 'media-card';
  card.dataset.index = globalIndex;

  const fileUrl = `/api/media?dir=${encodeURIComponent(scannedRoot)}&file=${encodeURIComponent(file.path)}`;

  let mediaHtml = '';
  if (file.type === 'image') {
    mediaHtml = `<img class="card-image" src="${fileUrl}" loading="lazy" alt="${file.name}">`;
  } else {
    mediaHtml = `
      <video class="card-video" preload="metadata" muted loop playsinline src="${fileUrl}"></video>
      <div class="video-overlay"><i class="bx bx-play"></i></div>
    `;
  }

  card.innerHTML = `
    <div class="card-media-wrapper">
      ${mediaHtml}
      <div class="card-info">
        <span class="card-title">${file.name}</span>
        <div class="card-meta">
          <span>${formatBytes(file.size)}</span>
          <span class="card-badge badge-${file.type}">${file.ext.replace('.', '')}</span>
        </div>
      </div>
    </div>
  `;

  // Autoplay video on hover
  if (file.type === 'video') {
    card.addEventListener('mouseenter', () => {
      const video = card.querySelector('video');
      if (video) video.play().catch(e => console.log('Autoplay play blocked', e));
    });

    card.addEventListener('mouseleave', () => {
      const video = card.querySelector('video');
      if (video) {
        video.pause();
        video.currentTime = 0;
      }
    });
  }

  // Lightbox trigger click
  card.addEventListener('click', () => {
    openLightbox(globalIndex);
  });

  return card;
}

// ==========================================================================
// Stats Panel Updater
// ==========================================================================
function updateStatsDisplay() {
  if (!scannedRoot) {
    document.getElementById('stat-total-count').innerText = '0';
    document.getElementById('stat-images-count').innerText = '0';
    document.getElementById('stat-videos-count').innerText = '0';
    document.getElementById('stat-total-size').innerText = '0 B';
    return;
  }

  const items = filteredFilesList;
  const images = items.filter(f => f.type === 'image');
  const videos = items.filter(f => f.type === 'video');
  const sizeSum = items.reduce((acc, current) => acc + current.size, 0);

  document.getElementById('stat-total-count').innerText = items.length.toString();
  document.getElementById('stat-images-count').innerText = images.length.toString();
  document.getElementById('stat-videos-count').innerText = videos.length.toString();
  document.getElementById('stat-total-size').innerText = formatBytes(sizeSum);
}

// ==========================================================================
// Lightbox Implementation
// ==========================================================================
function openLightbox(index) {
  lightboxActiveIndex = index;
  
  const lightbox = document.getElementById('media-lightbox');
  lightbox.style.display = 'flex';
  
  // Load item
  updateLightboxMedia();

  // Handle document scrolling lock
  document.body.style.overflow = 'hidden';
}

function closeLightbox() {
  stopSlideshow();
  const lightbox = document.getElementById('media-lightbox');
  lightbox.style.display = 'none';

  // Clear inner content to prevent video playing in background
  document.getElementById('lightbox-media-wrapper').innerHTML = '';

  // Restore scrolling
  document.body.style.overflow = '';
}

function updateLightboxMedia() {
  const file = filteredFilesList[lightboxActiveIndex];
  if (!file) return;

  const wrapper = document.getElementById('lightbox-media-wrapper');
  const filenameLabel = document.getElementById('lightbox-file-name');
  const indexLabel = document.getElementById('lightbox-index-display');

  filenameLabel.innerText = file.name;
  indexLabel.innerText = `${lightboxActiveIndex + 1} / ${filteredFilesList.length}`;

  wrapper.innerHTML = '';
  currentRotation = 0;
  currentZoom = 1.0;

  const fileUrl = `/api/media?dir=${encodeURIComponent(scannedRoot)}&file=${encodeURIComponent(file.path)}`;

  if (file.type === 'image') {
    const img = document.createElement('img');
    img.className = 'lightbox-image';
    img.id = 'lightbox-active-image';
    img.src = fileUrl;
    img.alt = file.name;
    img.addEventListener('dragstart', (e) => e.preventDefault());
    wrapper.appendChild(img);
    
    // Enable transform buttons
    toggleTransformButtons(true);
  } else {
    const video = document.createElement('video');
    video.className = 'lightbox-video';
    video.controls = true;
    video.autoplay = true;
    video.src = fileUrl;
    wrapper.appendChild(video);

    // Disable zoom / rotate buttons for video
    toggleTransformButtons(false);
  }

  // Set download link
  const dlLink = document.getElementById('btn-lightbox-download');
  dlLink.href = fileUrl;

  updateMetadataDrawer(file);
}

function toggleTransformButtons(enabled) {
  document.getElementById('btn-lightbox-rotate').disabled = !enabled;
  document.getElementById('btn-lightbox-zoom-in').disabled = !enabled;
  document.getElementById('btn-lightbox-zoom-out').disabled = !enabled;
}

function navigateLightbox(direction) {
  if (filteredFilesList.length === 0) return;

  lightboxActiveIndex += direction;

  // Wrap around boundaries
  if (lightboxActiveIndex >= filteredFilesList.length) {
    lightboxActiveIndex = 0;
  } else if (lightboxActiveIndex < 0) {
    lightboxActiveIndex = filteredFilesList.length - 1;
  }

  updateLightboxMedia();
}

// Zoom & Rotate image controls
function rotateLightboxImage() {
  const img = document.getElementById('lightbox-active-image');
  if (img) {
    currentRotation = (currentRotation + 90) % 360;
    applyImageTransforms(img);
  }
}

function zoomLightboxImage(factor) {
  const img = document.getElementById('lightbox-active-image');
  if (img) {
    currentZoom = Math.min(Math.max(currentZoom + factor, 0.5), 4.0);
    applyImageTransforms(img);
  }
}

function applyImageTransforms(element) {
  element.style.transform = `scale(${currentZoom}) rotate(${currentRotation}deg)`;
}

// Slideshow
function toggleSlideshow() {
  const btn = document.getElementById('btn-lightbox-slideshow');
  const icon = btn.querySelector('i');

  if (slideshowInterval) {
    stopSlideshow();
  } else {
    // Start
    icon.className = 'bx bx-pause';
    btn.classList.add('active');
    btn.title = 'Pause Slideshow';

    slideshowInterval = setInterval(() => {
      navigateLightbox(1);
    }, slideshowSpeed);
  }
}

function stopSlideshow() {
  if (slideshowInterval) {
    clearInterval(slideshowInterval);
    slideshowInterval = null;
    
    const btn = document.getElementById('btn-lightbox-slideshow');
    const icon = btn.querySelector('i');
    icon.className = 'bx bx-play';
    btn.classList.remove('active');
    btn.title = 'Play Slideshow';
  }
}

// Metadata slide panel
function toggleMetadataDrawer() {
  const drawer = document.getElementById('lightbox-metadata-drawer');
  const btn = document.getElementById('btn-lightbox-info');
  
  const isOpen = drawer.classList.toggle('open');
  if (isOpen) {
    btn.classList.add('active');
  } else {
    btn.classList.remove('active');
  }
}

function updateMetadataDrawer(file) {
  document.getElementById('meta-name').innerText = file.name;
  document.getElementById('meta-path').innerText = file.path;
  document.getElementById('meta-ext').innerText = file.ext.toUpperCase();
  document.getElementById('meta-size').innerText = formatBytes(file.size);
  document.getElementById('meta-date').innerText = formatDate(file.mtime);

  const resField = document.getElementById('meta-resolution');
  resField.innerText = 'Loading...';

  if (file.type === 'image') {
    const temp = new Image();
    temp.onload = () => {
      resField.innerText = `${temp.naturalWidth} x ${temp.naturalHeight} px`;
    };
    temp.onerror = () => {
      resField.innerText = 'Unavailable';
    };
    temp.src = `/api/media?dir=${encodeURIComponent(scannedRoot)}&file=${encodeURIComponent(file.path)}`;
  } else {
    const video = document.querySelector('.lightbox-video');
    if (video) {
      video.addEventListener('loadedmetadata', () => {
        resField.innerText = `${video.videoWidth} x ${video.videoHeight} px`;
      });
    } else {
      resField.innerText = 'Unavailable';
    }
  }
}

// ==========================================================================
// Formatting Helpers
// ==========================================================================
function formatBytes(bytes, decimals = 2) {
  if (!+bytes) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

function formatDate(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleString();
}
