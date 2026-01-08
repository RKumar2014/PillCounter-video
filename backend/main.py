"""
Pill Counter - Live Video Backend
FastAPI server with WebSocket support for real-time YOLO inference
"""

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from ultralytics import YOLO
import base64
import io
import time
import logging
from PIL import Image
import numpy as np
from typing import List, Dict
import asyncio

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize FastAPI app
app = FastAPI(
    title="Pill Counter Live API",
    description="Real-time pill detection using YOLO",
    version="1.0.0"
)

# CORS middleware - Allow your frontend to connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:5173",
        "https://*.vercel.app",
        "*"  # In production, replace with your actual domain
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global model instance (loaded once on startup)
model = None
MODEL_PATH = "best.pt"  # In Docker, the model is in /app/best.pt

# Configuration
CONFIG = {
    "confidence_threshold": 0.2,
    "image_size": 640,  # Lower for speed, higher for accuracy
    "max_detections": 100,
    "device": "cpu"  # Change to "cuda" or "0" if you have GPU
}


@app.on_event("startup")
async def load_model():
    """Load YOLO model on server startup"""
    global model
    try:
        logger.info(f"Loading YOLO model from {MODEL_PATH}...")
        model = YOLO(MODEL_PATH)
        model.to(CONFIG["device"])
        logger.info(f"✅ Model loaded successfully on {CONFIG['device']}")
        
        # Warm up the model with a dummy prediction
        logger.info("Warming up model...")
        dummy_image = np.zeros((640, 640, 3), dtype=np.uint8)
        _ = model.predict(dummy_image, conf=CONFIG["confidence_threshold"], verbose=False)
        logger.info("✅ Model warmed up and ready")
        
    except Exception as e:
        logger.error(f"❌ Failed to load model: {e}")
        raise


@app.get("/")
async def root():
    """Health check endpoint"""
    return {
        "status": "online",
        "service": "Pill Counter Live API",
        "model_loaded": model is not None,
        "config": CONFIG
    }


@app.get("/health")
async def health_check():
    """Detailed health check"""
    if model is None:
        raise HTTPException(status_code=503, detail="Model not loaded")
    
    return JSONResponse(
        status_code=200,
        content={
            "status": "healthy",
            "model": "loaded",
            "device": CONFIG["device"],
            "confidence_threshold": CONFIG["confidence_threshold"],
            "image_size": CONFIG["image_size"]
        }
    )


@app.post("/detect")
async def detect_single_image(file: UploadFile = File(...)):
    """
    Single image detection endpoint
    Accepts multipart/form-data file upload
    """
    if model is None:
        raise HTTPException(status_code=503, detail="Model not loaded")
    
    try:
        # Read uploaded file
        image_bytes = await file.read()
        
        # Convert to PIL Image
        image = Image.open(io.BytesIO(image_bytes))
        
        # Convert to RGB if needed
        if image.mode != "RGB":
            image = image.convert("RGB")
        
        # Run inference
        start_time = time.time()
        results = model.predict(
            image,
            conf=CONFIG["confidence_threshold"],
            imgsz=CONFIG["image_size"],
            verbose=False
        )
        inference_time = (time.time() - start_time) * 1000  # Convert to ms
        
        # Extract detections
        detections = []
        if len(results) > 0 and results[0].boxes is not None:
            boxes = results[0].boxes
            for i, box in enumerate(boxes):
                xyxy = box.xyxy[0].cpu().numpy()
                conf = float(box.conf[0].cpu().numpy())
                
                detections.append({
                    "x": float(xyxy[0]),
                    "y": float(xyxy[1]),
                    "width": float(xyxy[2] - xyxy[0]),
                    "height": float(xyxy[3] - xyxy[1]),
                    "confidence": conf,
                    "class": "pill",
                    "index": i
                })
        
        logger.info(f"✅ Detected {len(detections)} pills in {inference_time:.1f}ms")
        
        return {
            "success": True,
            "count": len(detections),
            "detections": detections,
            "inference_time_ms": round(inference_time, 2),
            "image_size": {
                "width": image.width,
                "height": image.height
            }
        }
        
    except Exception as e:
        logger.error(f"Detection error: {e}")
        raise HTTPException(status_code=500, detail=f"Detection failed: {str(e)}")


@app.websocket("/ws/live")
async def websocket_live_detection(websocket: WebSocket):
    """
    WebSocket endpoint for live video detection
    Receives frames and sends back detections in real-time
    """
    await websocket.accept()
    logger.info("WebSocket connection established")
    
    if model is None:
        await websocket.send_json({
            "error": "Model not loaded",
            "success": False
        })
        await websocket.close()
        return
    
    frame_count = 0
    
    try:
        while True:
            # Receive frame data from client
            data = await websocket.receive_json()
            
            if "image" not in data:
                await websocket.send_json({
                    "error": "No image data received",
                    "success": False
                })
                continue
            
            try:
                # Decode base64 image
                image_base64 = data["image"]
                image_bytes = base64.b64decode(image_base64)
                
                # Convert to PIL Image
                image = Image.open(io.BytesIO(image_bytes))
                
                # Convert to RGB if needed
                if image.mode != "RGB":
                    image = image.convert("RGB")
                
                # Run inference
                start_time = time.time()
                results = model.predict(
                    image,
                    conf=CONFIG["confidence_threshold"],
                    imgsz=CONFIG["image_size"],
                    verbose=False
                )
                inference_time = (time.time() - start_time) * 1000
                
                # Extract detections
                detections = []
                if len(results) > 0 and results[0].boxes is not None:
                    boxes = results[0].boxes
                    for i, box in enumerate(boxes):
                        xyxy = box.xyxy[0].cpu().numpy()
                        conf = float(box.conf[0].cpu().numpy())
                        
                        # Calculate center point for tracking
                        center_x = float((xyxy[0] + xyxy[2]) / 2)
                        center_y = float((xyxy[1] + xyxy[3]) / 2)
                        
                        detections.append({
                            "x": float(xyxy[0]),
                            "y": float(xyxy[1]),
                            "width": float(xyxy[2] - xyxy[0]),
                            "height": float(xyxy[3] - xyxy[1]),
                            "centerX": center_x,
                            "centerY": center_y,
                            "confidence": conf,
                            "class": "pill"
                        })
                
                frame_count += 1
                
                # Send results back to client
                await websocket.send_json({
                    "success": True,
                    "frame": frame_count,
                    "count": len(detections),
                    "detections": detections,
                    "inference_time_ms": round(inference_time, 2),
                    "image_size": {
                        "width": image.width,
                        "height": image.height
                    },
                    "timestamp": time.time()
                })
                
                # Log every 10 frames
                if frame_count % 10 == 0:
                    logger.info(f"Processed {frame_count} frames | Last: {len(detections)} pills | {inference_time:.1f}ms")
                
            except Exception as e:
                logger.error(f"Frame processing error: {e}")
                await websocket.send_json({
                    "error": f"Processing failed: {str(e)}",
                    "success": False,
                    "frame": frame_count
                })
    
    except WebSocketDisconnect:
        logger.info(f"WebSocket disconnected. Total frames processed: {frame_count}")
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        try:
            await websocket.close()
        except:
            pass


@app.post("/config")
async def update_config(new_config: Dict):
    """Update detection configuration"""
    global CONFIG
    
    allowed_keys = ["confidence_threshold", "image_size", "max_detections"]
    
    for key, value in new_config.items():
        if key in allowed_keys:
            CONFIG[key] = value
            logger.info(f"Config updated: {key} = {value}")
    
    return {
        "success": True,
        "config": CONFIG
    }


@app.get("/config")
async def get_config():
    """Get current configuration"""
    return CONFIG


if __name__ == "__main__":
    import uvicorn
    
    # Run server
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,  # Auto-reload on code changes (disable in production)
        log_level="info"
    )
