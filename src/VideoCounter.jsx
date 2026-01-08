import { useState, useRef, useEffect } from 'react';
import { processAndDisplayImage } from './imageProcessing';
import BottomNav from './BottomNav';
import './VideoCounter.css';

export default function VideoCounter({ onBack }) {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const overlayCanvasRef = useRef(null);
    const [isRunning, setIsRunning] = useState(false);
    const [pillCount, setPillCount] = useState(0);
    const [detections, setDetections] = useState([]);
    const [isProcessing, setIsProcessing] = useState(false);
    const [capturedFrame, setCapturedFrame] = useState(null);
    const [capturedDetections, setCapturedDetections] = useState([]);
    const intervalRef = useRef(null);
    const animationRef = useRef(null);
    const autoStopTimerRef = useRef(null); // Timer for auto-stop after 5 seconds
    const elapsedTimerRef = useRef(null); // Timer for elapsed seconds debug
    const startTimeRef = useRef(null); // Track start time for elapsed counter

    // Start camera
    useEffect(() => {
        startCamera();
        return () => {
            stopCamera();
            // Clean up auto-stop timer on unmount
            if (autoStopTimerRef.current) {
                clearTimeout(autoStopTimerRef.current);
            }
        };
    }, []);

    // Draw detections on overlay canvas - just numbers on pills (no boxes)
    useEffect(() => {
        // Use captured detections if stopped, otherwise live detections
        const activeDetections = capturedFrame ? capturedDetections : detections;
        if (!activeDetections || activeDetections.length === 0) return;

        const drawOverlay = () => {
            const video = videoRef.current;
            const overlay = overlayCanvasRef.current;
            const capturedImg = document.querySelector('.captured-frame');

            // Use captured image dimensions if stopped, otherwise video
            const sourceElement = capturedFrame ? capturedImg : video;
            if (!sourceElement || !overlay) {
                animationRef.current = requestAnimationFrame(drawOverlay);
                return;
            }

            // For video, check if it's ready
            if (!capturedFrame && video.videoWidth === 0) {
                animationRef.current = requestAnimationFrame(drawOverlay);
                return;
            }

            // Set overlay canvas to match source element display size
            const rect = sourceElement.getBoundingClientRect();
            overlay.width = rect.width;
            overlay.height = rect.height;

            const ctx = overlay.getContext('2d');
            ctx.clearRect(0, 0, overlay.width, overlay.height);

            // The detections are in the coordinate space of the captured frame
            // Get source dimensions
            const sourceWidth = capturedFrame ? capturedImg.naturalWidth : video.videoWidth;
            const sourceHeight = capturedFrame ? capturedImg.naturalHeight : video.videoHeight;

            // We need to scale to the display size (rect.width x rect.height)
            const scaleX = rect.width / sourceWidth;
            const scaleY = rect.height / sourceHeight;

            // Draw each detection - just numbers centered on pills
            activeDetections.forEach((det, index) => {
                // Scale detection coordinates from frame space to display space
                const scaledX = det.x * scaleX;
                const scaledY = det.y * scaleY;
                const scaledWidth = det.width * scaleX;
                const scaledHeight = det.height * scaleY;

                // Calculate center of pill in display coordinates
                const centerX = scaledX + scaledWidth / 2;
                const centerY = scaledY + scaledHeight / 2;

                // Font size based on scaled pill size
                const avgSize = (scaledWidth + scaledHeight) / 2;
                const fontSize = Math.max(16, Math.min(40, avgSize * 0.5));

                ctx.font = `bold ${fontSize}px Arial`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';

                const number = (index + 1).toString();

                // White outline for visibility
                ctx.strokeStyle = '#FFFFFF';
                ctx.lineWidth = Math.max(3, fontSize / 6);
                ctx.strokeText(number, centerX, centerY);

                // Black number
                ctx.fillStyle = '#000000';
                ctx.fillText(number, centerX, centerY);
            });

            animationRef.current = requestAnimationFrame(drawOverlay);
        };

        drawOverlay();

        return () => {
            if (animationRef.current) {
                cancelAnimationFrame(animationRef.current);
            }
        };
    }, [detections, capturedFrame, capturedDetections]);

    const startCamera = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: 'environment',
                    width: { ideal: 1920 },
                    height: { ideal: 1080 }
                }
            });
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
            }
        } catch (err) {
            console.error('Camera error:', err);
            alert('Cannot access camera');
        }
    };

    const stopCamera = () => {
        console.log('🎥 Stopping camera...');

        // Stop all video tracks
        if (videoRef.current?.srcObject) {
            videoRef.current.srcObject.getTracks().forEach(track => {
                track.stop();
                console.log('📹 Track stopped:', track.kind);
            });
            videoRef.current.srcObject = null;
        }

        // Clear intervals and animations
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
        if (animationRef.current) {
            cancelAnimationFrame(animationRef.current);
            animationRef.current = null;
        }

        // Clear auto-stop timer
        if (autoStopTimerRef.current) {
            clearTimeout(autoStopTimerRef.current);
            autoStopTimerRef.current = null;
        }

        // Clear elapsed timer
        if (elapsedTimerRef.current) {
            clearInterval(elapsedTimerRef.current);
            elapsedTimerRef.current = null;
        }

        console.log('✅ Camera fully stopped');
    };

    // Convert base64 to File object
    const base64ToFile = (base64String, filename = 'frame.jpg') => {
        const arr = base64String.split(',');
        const mime = arr[0].match(/:(.*?);/)[1];
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
            u8arr[n] = bstr.charCodeAt(n);
        }
        return new File([u8arr], filename, { type: mime });
    };

    const captureFrame = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || video.videoWidth === 0) return null;

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0);

        return canvas.toDataURL('image/jpeg', 0.8);
    };

    const processFrame = async () => {
        if (isProcessing) return;

        setIsProcessing(true);
        const frameData = captureFrame();

        if (frameData) {
            try {
                const file = base64ToFile(frameData);
                const result = await processAndDisplayImage(file);
                setPillCount(result.pillCount || 0);
                setDetections(result.detections || []);
            } catch (err) {
                console.error('Processing error:', err);
                // Stop counting on error
                clearInterval(intervalRef.current);
                intervalRef.current = null;
                setIsRunning(false);
                alert('API Error: ' + (err.message || 'Failed to count pills. Please try again.'));
            }
        } else {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
            setIsRunning(false);
            alert('Camera not ready');
        }

        setIsProcessing(false);
    };

    const stopCounting = () => {
        console.log('🛑 stopCounting called, isRunning:', isRunning);
        
        // REMOVED early return - always cleanup even if state is stale
        // This fixes the bug where auto-stop timer fires with stale isRunning=false

        // Capture frame
        const frameData = captureFrame();
        if (frameData) {
            setCapturedFrame(frameData);
            setCapturedDetections(detections);
            console.log('📸 Frame captured');
        }

        // Stop processing interval
        clearInterval(intervalRef.current);
        intervalRef.current = null;
        console.log('⏸️ Processing interval cleared');

        // Clear auto-stop timer if it exists
        if (autoStopTimerRef.current) {
            clearTimeout(autoStopTimerRef.current);
            autoStopTimerRef.current = null;
            console.log('⏱️ Auto-stop timer cleared');
        }

        // Clear elapsed timer if it exists
        if (elapsedTimerRef.current) {
            clearInterval(elapsedTimerRef.current);
            elapsedTimerRef.current = null;
            console.log('⏱️ Elapsed timer cleared');
        }

        // Stop camera stream
        if (videoRef.current?.srcObject) {
            videoRef.current.srcObject.getTracks().forEach(track => track.stop());
            videoRef.current.srcObject = null;
            console.log('📹 Camera stopped');
        }

        setIsRunning(false);
        console.log('✅ Stopped successfully');
    };

    const toggleCounting = async () => {
        console.log('🔄 toggleCounting called, current isRunning:', isRunning);
        
        // Use intervalRef as source of truth (fixes stale closure bug with isRunning)
        const isActuallyRunning = intervalRef.current !== null;
        console.log('🔍 intervalRef exists?', isActuallyRunning);

        if (isActuallyRunning) {
            console.log('➡️ Stopping manually');
            stopCounting();
        } else {
            console.log('➡️ Starting video counting');
            // START: Clear captured frame and restart camera
            setCapturedFrame(null);
            setCapturedDetections([]);

            // Restart camera if it was stopped
            if (!videoRef.current?.srcObject) {
                await startCamera();
            }

            // Wait a moment for video to be ready
            setTimeout(() => {
                intervalRef.current = setInterval(processFrame, 2000);
                setIsRunning(true);
                processFrame();
                console.log('▶️ Video counting started');

                // Start elapsed time counter for debugging
                startTimeRef.current = Date.now();
                elapsedTimerRef.current = setInterval(() => {
                    const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
                    console.log(`⏱️ Elapsed: ${elapsed}s`);
                }, 1000);

                // Set auto-stop timer for 5 seconds
                console.log('⏱️ Setting auto-stop timer for 5 seconds');
                autoStopTimerRef.current = setTimeout(() => {
                    console.log('⏱️ Auto-stop timer fired at 5 seconds! Calling stopCounting...');
                    stopCounting();
                }, 5000);
                console.log('⏱️ Timer ID:', autoStopTimerRef.current);
            }, 300);
        }
    };

    return (
        <div className="video-counter">
            <div className="video-header">
                <button onClick={onBack} className="back-btn-small">
                    ←
                </button>

                <div className="header-pill-count-big">
                    <span className="header-count-number-big">{pillCount}</span>
                    <span className="header-count-label">PILLS</span>
                </div>
            </div>

            <div className="video-container">
                {/* Show captured frame when stopped, otherwise live video */}
                {capturedFrame ? (
                    <img
                        src={capturedFrame}
                        alt="Captured frame"
                        className="captured-frame"
                    />
                ) : (
                    <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        className="video-stream"
                    />
                )}
                <canvas ref={canvasRef} style={{ display: 'none' }} />

                {/* Overlay canvas for drawing detections */}
                <canvas
                    ref={overlayCanvasRef}
                    className="detection-overlay"
                />
            </div>

            {/* Bottom Navigation with Start/Stop in the middle */}
            <BottomNav
                onHome={onBack}
                onAction={toggleCounting}
                actionIcon={isRunning ? "Stop" : "Start"}
                actionLabel={isRunning ? "Stop" : "Start"}
                onSettings={() => alert('Settings coming soon!')}
                showAction={true}
            />
        </div>
    );
}
