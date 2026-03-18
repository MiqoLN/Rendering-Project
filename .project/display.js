const http = require("http");
const fs = require("fs");
const path = require("path");

const IMAGE_DIR = path.join(__dirname, "..", "ppm");

// Minimal P3 parser (ASCII). Returns { width, height, maxval, data: [r,g,b,...] }
// Now handles incomplete pixel data by filling missing pixels with black
function parseP3PPM(text) {
  const tokens = text.trim().split(/\s+/).filter(t => t.length > 0);

  if (tokens[0] !== "P3") throw new Error("Only P3 PPM supported");
  const width = parseInt(tokens[1], 10);
  const height = parseInt(tokens[2], 10);
  const maxval = parseInt(tokens[3], 10);

  if (!Number.isFinite(width) || !Number.isFinite(height) || !Number.isFinite(maxval)) {
    throw new Error(`Invalid header: width=${tokens[1]}, height=${tokens[2]}, maxval=${tokens[3]}`);
  }

  const expectedPixels = width * height * 3;
  const raw = tokens.slice(4).map(Number);
  
  // Instead of throwing an error, handle incomplete data
  const data = new Uint8ClampedArray(expectedPixels);

  // Fill with available data, rest will be 0 (black) by default
  const availableData = Math.min(raw.length, expectedPixels);
  for (let i = 0; i < availableData; i++) {
    const v = raw[i];
    if (!Number.isFinite(v)) {
      // Skip invalid values, leave as 0
      continue;
    }
    data[i] = maxval === 255 ? v : Math.round((v / maxval) * 255);
  }

  return { width, height, maxval, data, isComplete: raw.length >= expectedPixels };
}

function getGalleryData() {
  const files = fs.existsSync(IMAGE_DIR)
    ? fs.readdirSync(IMAGE_DIR).filter((f) => f.toLowerCase().endsWith(".ppm"))
    : [];

  const images = [];
  for (const f of files) {
    try {
      const ppm = fs.readFileSync(path.join(IMAGE_DIR, f), "utf8");
      const { width, height, data, isComplete } = parseP3PPM(ppm);
      images.push({
        name: f,
        width,
        height,
        data: Array.from(data),
        isComplete
      });
    } catch (e) {
      images.push({ name: f, error: true });
    }
  }
  
  return images;
}

http
  .createServer((req, res) => {
    // API endpoint for fetching gallery data
    if (req.url === "/api/gallery") {
      const data = getGalleryData();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
      return;
    }

    // Main page
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>PPM Gallery (P3)</title>
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  :root { font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif; color-scheme: light dark; }
  body { margin: 0; padding: 24px; }
  h1 { margin: 0 0 12px; font-size: 1.25rem; }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 16px;
  }
  .card {
    border: 1px solid #9993;
    border-radius: 12px;
    padding: 12px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }
  /* The key requirements */
  .ppm-canvas {
    width: 100%;
    min-width: 200px;
    max-width: 250px;
    /* no filter */
    filter: none;
    /* ensure no smoothing when browser scales */
    image-rendering: pixelated;
    image-rendering: crisp-edges;
  }
  .name { font-size: 0.9rem; opacity: 0.8; word-break: break-all; text-align: center; }
  .empty { opacity: 0.7; }
  header { display: flex; align-items: baseline; gap: 8px; margin-bottom: 12px; }
  #count { opacity: 0.7; font-size: 0.95rem; }
  .rendering-badge {
    display: inline-block;
    background: #ff9800;
    color: white;
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 0.75rem;
    font-weight: 500;
    margin-left: 4px;
  }
  #refresh-status {
    opacity: 0.6;
    font-size: 0.85rem;
    margin-left: auto;
  }
  @keyframes pulse {
    0%, 100% { opacity: 0.6; }
    50% { opacity: 0.8; }
  }
  .refreshing {
    animation: pulse 0.5s ease-in-out;
  }
</style>
</head>
<body>
  <header>
    <h1>PPM Gallery</h1>
    <span id="count">(0 images)</span>
    <span id="refresh-status">Auto-refresh: 2s</span>
  </header>
  <div class="grid" id="gallery"></div>
  <script>
    const gallery = document.getElementById('gallery');
    const countEl = document.getElementById('count');
    const refreshStatus = document.getElementById('refresh-status');
    
    // Store canvas contexts for efficient updates
    const canvasContexts = new Map();
    
    function safeId(name) {
      return name.replace(/[^a-z0-9_-]/gi, "_");
    }
    
    function renderImage(canvasId, width, height, data) {
      let ctx = canvasContexts.get(canvasId);
      if (!ctx) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        ctx = canvas.getContext("2d");
        ctx.imageSmoothingEnabled = false;
        canvasContexts.set(canvasId, ctx);
      }
      
      const img = ctx.createImageData(width, height);
      const src = new Uint8ClampedArray(data);
      
      // expand RGB to RGBA
      for (let i = 0, j = 0; i < src.length; i += 3, j += 4) {
        img.data[j]     = src[i];
        img.data[j + 1] = src[i + 1];
        img.data[j + 2] = src[i + 2];
        img.data[j + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    }
    
    function updateGallery(images) {
      // Update count
      countEl.textContent = \`(\${images.length} image\${images.length === 1 ? "" : "s"})\`;
      
      if (images.length === 0) {
        gallery.innerHTML = '<p class="empty">No <code>.ppm</code> files found. Add some to the <code>ppm/</code> folder.</p>';
        return;
      }
      
      // Get current image names
      const currentImages = new Set(
        Array.from(gallery.querySelectorAll('.card')).map(card => card.dataset.name)
      );
      const newImages = new Set(images.map(img => img.name));
      
      // Remove deleted images
      for (const name of currentImages) {
        if (!newImages.has(name)) {
          const card = gallery.querySelector(\`[data-name="\${CSS.escape(name)}"]\`);
          if (card) card.remove();
          canvasContexts.delete('c-' + safeId(name));
        }
      }
      
      // Add or update images
      images.forEach((img, index) => {
        const cid = 'c-' + safeId(img.name);
        let card = gallery.querySelector(\`[data-name="\${CSS.escape(img.name)}"]\`);
        
        if (!card) {
          // Create new card
          card = document.createElement('div');
          card.className = 'card';
          card.dataset.name = img.name;
          
          if (img.error) {
            card.innerHTML = \`<p>Error loading file \${img.name}</p>\`;
          } else {
            const statusBadge = img.isComplete ? '' : '<span class="rendering-badge">Rendering...</span>';
            card.innerHTML = \`
              <canvas id="\${cid}" width="\${img.width}" height="\${img.height}" class="ppm-canvas"></canvas>
              <div class="name">\${img.name} \${statusBadge}</div>
            \`;
          }
          
          gallery.appendChild(card);
        } else {
          // Update existing card's badge
          if (!img.error) {
            const nameDiv = card.querySelector('.name');
            const statusBadge = img.isComplete ? '' : '<span class="rendering-badge">Rendering...</span>';
            nameDiv.innerHTML = \`\${img.name} \${statusBadge}\`;
          }
        }
        
        // Render/update the image
        if (!img.error) {
          renderImage(cid, img.width, img.height, img.data);
        }
      });
    }
    
    async function refresh() {
      try {
        if (refreshStatus) refreshStatus.classList.add('refreshing');
        const response = await fetch('/api/gallery');
        const images = await response.json();
        updateGallery(images);
        if (refreshStatus) {
          setTimeout(() => refreshStatus.classList.remove('refreshing'), 500);
        }
      } catch (e) {
        console.error('Refresh failed:', e);
      }
    }
    
    // Initial load
    refresh();
    
    // Auto-refresh every 2 seconds
    let refreshTimer = setInterval(refresh, 2000);
    
    // Clean up timer when page is hidden/unloaded
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        clearInterval(refreshTimer);
      } else {
        refreshTimer = setInterval(refresh, 2000);
      }
    });
  </script>
</body>
</html>`;

    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
  })
  .listen(3000, () => {});