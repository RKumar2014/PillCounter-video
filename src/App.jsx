// App.jsx
// Fixed version - Integrates HomePage_Simple with existing camera functionality

import React, { useState, useRef } from 'react';
import HomePage from './HomePage_Simple';
import ResultsDisplay from './ResultsDisplay';
import VideoCounter from './VideoCounter';
import {
    validateAndCompressImage,
    processAndDisplayImage,
    getErrorMessage
} from './imageProcessing';
import './App.css';
import './HomePage_Simple.css';

// Recent History Storage
const RECENT_HISTORY_KEY = 'pillcounter_recent_history';

// Create thumbnail from image file
async function makeThumbDataUrl(file, maxW = 100, maxH = 100, quality = 0.7) {
    const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });

    const img = new Image();
    img.src = dataUrl;
    await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
    });

    let w = img.width, h = img.height;
    const scale = Math.min(maxW / w, maxH / h, 1);
    w = Math.round(w * scale);
    h = Math.round(h * scale);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);

    return canvas.toDataURL('image/jpeg', quality);
}

// Save to recent history
function saveRecentHistory({ thumbDataUrl, pillCount }) {
    const item = {
        id: `${Date.now()}`,
        thumbDataUrl,
        pillCount,
        ts: Date.now(),
    };

    const existing = JSON.parse(localStorage.getItem(RECENT_HISTORY_KEY) || '[]');
    const next = [item, ...existing].slice(0, 5); // Keep only 5 most recent
    localStorage.setItem(RECENT_HISTORY_KEY, JSON.stringify(next));
}

// Get recent history
export function getRecentHistory() {
    try {
        return JSON.parse(localStorage.getItem(RECENT_HISTORY_KEY) || '[]');
    } catch {
        return [];
    }
}

function App() {
    // State management
    const [currentScreen, setCurrentScreen] = useState('home'); // 'home', 'camera', 'video', 'results'
    const [results, setResults] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [progress, setProgress] = useState({ percent: 0, message: '' });
    const [recentHistory, setRecentHistory] = useState(getRecentHistory());

    const fileInputRef = useRef(null);
    const cameraInputRef = useRef(null);

    // Handle Quick Count button click from HomePage
    const handleQuickCount = () => {
        setCurrentScreen('camera');
    };

    // Handle image capture and processing
    const handleImageCapture = async (file) => {
        if (!file) return;

        try {
            setIsLoading(true);
            setError(null);
            setProgress({ percent: 0, message: 'Starting...' });

            // Validate and compress image
            const validatedFile = await validateAndCompressImage(file);
            setProgress({ percent: 20, message: 'Image validated' });

            // Process image
            const result = await processAndDisplayImage(
                validatedFile,
                (percent, message) => {
                    setProgress({ percent, message });
                }
            );

            // Save to recent history
            try {
                const thumbDataUrl = await makeThumbDataUrl(validatedFile);
                saveRecentHistory({ thumbDataUrl, pillCount: result.pillCount ?? 0 });
                // Refresh history state
                setRecentHistory(getRecentHistory());
            } catch (e) {
                console.warn('Could not save recent history thumbnail:', e);
            }

            // Update results and show results screen
            setResults(result);
            setCurrentScreen('results');
            setIsLoading(false);

        } catch (err) {
            setIsLoading(false);
            setError(getErrorMessage(err));
            console.error('Image capture error:', err);
        }
    };

    const handleFileSelect = (event) => {
        const file = event.target.files[0];
        if (file) {
            handleImageCapture(file);
        }
    };

    const handleCameraCapture = (event) => {
        const file = event.target.files[0];
        if (file) {
            handleImageCapture(file);
        }
    };

    const handleRetake = () => {
        // Clean up previous results
        if (results?.originalImageUrl) {
            URL.revokeObjectURL(results.originalImageUrl);
        }

        setResults(null);
        setError(null);
        setProgress({ percent: 0, message: '' });

        // Reset file inputs
        if (fileInputRef.current) fileInputRef.current.value = '';
        if (cameraInputRef.current) cameraInputRef.current.value = '';

        // Go back to camera screen
        setCurrentScreen('camera');
    };

    const handleBackToHome = () => {
        // Reset everything and go back to home
        if (results?.originalImageUrl) {
            URL.revokeObjectURL(results.originalImageUrl);
        }

        setResults(null);
        setError(null);
        setProgress({ percent: 0, message: '' });

        if (fileInputRef.current) fileInputRef.current.value = '';
        if (cameraInputRef.current) cameraInputRef.current.value = '';

        // Refresh history when going back to home
        setRecentHistory(getRecentHistory());
        setCurrentScreen('home');
    };

    const handleSave = () => {
        console.log('Results saved');
        // You can add additional save logic here
    };

    const handleUserGuideClick = () => {
        // Open PDF in new tab
        window.open('/CountRX_Quick_User_Guide.pdf', '_blank');
    };

    // SCREEN 1: Home Page (Feature #1)
    if (currentScreen === 'home') {
        return <HomePage onQuickCount={handleQuickCount} recentHistory={recentHistory} />;
    }

    // SCREEN 2.5: Video Counter Mode
    if (currentScreen === 'video') {
        return <VideoCounter onBack={handleBackToHome} />;
    }

    // SCREEN 3: Results Display
    if (currentScreen === 'results' && results) {
        return (
            <ResultsDisplay
                originalImageUrl={results.originalImageUrl}
                detections={results.detections}
                pillCount={results.pillCount}
                originalWidth={results.originalWidth}
                originalHeight={results.originalHeight}
                onRetake={handleRetake}
                onSave={handleSave}
                onBack={handleBackToHome}
            />
        );
    }

    // SCREEN 2: Camera/Capture Screen
    return (
        <div className="app">
            <div className="capture-screen">
                {/* Header with back button */}
                <header className="app-header">
                    <button
                        className="back-button"
                        onClick={handleBackToHome}
                        disabled={isLoading}
                    >
                        ← Back
                    </button>
                    <h1 className="app-title">
                        <span className="title-icon">
                            <svg width="40" height="40" viewBox="0 0 80 80" fill="none" style={{ verticalAlign: 'middle' }}>
                                <ellipse
                                    cx="40"
                                    cy="40"
                                    rx="15"
                                    ry="32"
                                    fill="#1a4d4d"
                                    transform="rotate(-30 40 40)"
                                />
                                <ellipse
                                    cx="40"
                                    cy="40"
                                    rx="15"
                                    ry="32"
                                    fill="#00d9a3"
                                    transform="rotate(-30 40 40)"
                                    clipPath="polygon(0 0, 100% 0, 100% 50%, 0 50%)"
                                />
                            </svg>
                        </span>
                    </h1>
                    <p className="app-subtitle">
                        Take or choose a photo to count pills
                    </p>
                </header>

                {/* Main content area */}
                <div className="capture-content">
                    {error && (
                        <div className="error-message">
                            <div className="error-icon">⚠️</div>
                            <p className="error-text">{error}</p>
                            <button
                                className="error-dismiss"
                                onClick={() => setError(null)}
                            >
                                Dismiss
                            </button>
                        </div>
                    )}

                    <div className="capture-options">
                        {/* Camera capture button */}
                        <div className="capture-option">
                            <input
                                ref={cameraInputRef}
                                type="file"
                                accept="image/*"
                                capture="environment"
                                onChange={handleCameraCapture}
                                style={{ display: 'none' }}
                                id="camera-input"
                                disabled={isLoading}
                            />
                            <label
                                htmlFor="camera-input"
                                className={`capture-button camera ${isLoading ? 'disabled' : ''}`}
                            >
                                <span className="button-icon">📸</span>
                                <span className="button-label">Take Photo</span>
                                <span className="button-hint">Use your camera</span>
                            </label>
                        </div>

                        <div className="divider">
                            <span>or</span>
                        </div>

                        {/* Video Mode button */}
                        <div className="capture-option">
                            <button
                                onClick={() => setCurrentScreen('video')}
                                className={`capture-button video ${isLoading ? 'disabled' : ''}`}
                                disabled={isLoading}
                            >
                                <span className="button-icon">🎥</span>
                                <span className="button-label">Video Mode</span>
                                <span className="button-hint">Live counting</span>
                            </button>
                        </div>

                        <div className="divider">
                            <span>or</span>
                        </div>

                        {/* File upload button */}
                        <div className="capture-option">
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleFileSelect}
                                style={{ display: 'none' }}
                                id="file-input"
                                disabled={isLoading}
                            />
                            <label
                                htmlFor="file-input"
                                className={`capture-button upload ${isLoading ? 'disabled' : ''}`}
                            >
                                <span className="button-icon">🖼️</span>
                                <span className="button-label">Choose Photo</span>
                                <span className="button-hint">From your gallery</span>
                            </label>
                        </div>
                    </div>

                    {/* Tips section */}
                    <div className="tips-section">
                        <h3 className="tips-title">📋 Tips for Best Results</h3>
                        <ul className="tips-list">
                            <li>
                                <span className="tip-icon">💡</span>
                                <span>Ensure good lighting without harsh shadows</span>
                            </li>
                            <li>
                                <span className="tip-icon">🎨</span>
                                <span>Use a contrasting background</span>
                            </li>
                            <li>
                                <span className="tip-icon">📏</span>
                                <span>Spread pills apart so they don't touch</span>
                            </li>
                            <li>
                                <span className="tip-icon">📷</span>
                                <span>Hold camera directly above pills</span>
                            </li>
                        </ul>
                    </div>
                </div>

                {/* Footer */}
                <footer className="app-footer">
                    <p>Powered by AI • Privacy-First • No Data Stored</p>
                </footer>

                {/* Bottom Navigation */}
                <div className="bottom-nav">
                    <button className="nav-item" onClick={handleBackToHome}>
                        <span className="nav-icon">🏠</span>
                        <span className="nav-label">Home</span>
                    </button>
                    <button className="nav-item" onClick={handleUserGuideClick}>
                        <span className="nav-icon">❓</span>
                        <span className="nav-label">User Guide</span>
                    </button>
                    <button className="nav-item">
                        <span className="nav-icon">⚙️</span>
                        <span className="nav-label">Settings</span>
                    </button>
                </div>
            </div>

            {/* Loading Overlay */}
            {isLoading && (
                <div className="loading-overlay">
                    <div className="loading-card">
                        <div className="loading-spinner"></div>
                        <p className="loading-message">{progress.message}</p>
                        <div className="progress-bar">
                            <div
                                className="progress-fill"
                                style={{ width: `${progress.percent}%` }}
                            />
                        </div>
                        <p className="progress-percent">{Math.round(progress.percent)}%</p>
                    </div>
                </div>
            )}
        </div>
    );
}

export default App;
