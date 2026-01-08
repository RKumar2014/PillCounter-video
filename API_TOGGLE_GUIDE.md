# API TOGGLE INSTRUCTIONS

## How to Switch Between Local Model and Roboflow API

### File: `src/imageProcessing.js`

**Line 7:** Change the `USE_LOCAL_MODEL` constant:

```javascript
const USE_LOCAL_MODEL = true;   // Use local YOLO model (backend at localhost:8000)
const USE_LOCAL_MODEL = false;  // Use Roboflow API (cloud-based)
```

### When to Use Each:

**Local Model (true):**
- ✅ Faster inference (~30-50ms)
- ✅ Free (no API costs)
- ✅ Works offline
- ❌ Requires backend running (`.\start-backend.bat`)

**Roboflow API (false):**
- ✅ No local setup needed
- ✅ Always available
- ❌ Requires internet connection
- ❌ API costs (free tier available)

### Steps to Switch:

1. Open `src/imageProcessing.js`
2. Go to line 7
3. Change `USE_LOCAL_MODEL = true` to `false` (or vice versa)
4. Save file
5. Refresh browser (no rebuild needed with Vite's hot reload)

---

**Current Setting:** Local YOLO Model
