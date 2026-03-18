#!/bin/bash

# ===== Project paths =====
PROJECT_ROOT="./"
PPM_DIR="$PROJECT_ROOT/ppm"
OUT_DIR="$PROJECT_ROOT/out"
EXECUTABLE="$PROJECT_ROOT/bin/raytracer"
DISPLAY_JS="$PROJECT_ROOT/.project/display.js"

# ===== 1️⃣ Build C++ project =====
echo "Building C++ project..."
cd "$PROJECT_ROOT"
make

# ===== 2️⃣ Run Node.js gallery server in background =====
echo "Starting gallery server..."
# Kill previous instances if any
pkill -f "$DISPLAY_JS" 2>/dev/null || true
node "$DISPLAY_JS" &
NODE_PID=$!
sleep 1  # give Node a moment to start

# ===== 3️⃣ Run raytracer to generate image =====
echo "Running raytracer..."
mkdir -p "$OUT_DIR"
"$EXECUTABLE" > "$OUT_DIR/image.ppm"

# ===== 4️⃣ Copy output to gallery folder =====
mkdir -p "$PPM_DIR"
cp "$OUT_DIR/image.ppm" "$PPM_DIR/"

# ===== 5️⃣ Open Chrome to localhost =====
echo "Opening gallery in Chrome..."
# Adjust path to Chrome if needed
if command -v google-chrome >/dev/null 2>&1; then
    google-chrome http://localhost:3000 &
elif command -v chrome >/dev/null 2>&1; then
    chrome http://localhost:3000 &
else
    echo "Please open your browser manually: http://localhost:3000"
fi

# ===== 6️⃣ Notify user =====
echo "Setup complete. Node server running (PID=$NODE_PID)."
echo "Raytracer executed, image copied to ppm/."
echo "Gallery should be visible at http://localhost:3000"