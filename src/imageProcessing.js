// imageProcessing.js
// Image processing utility for pill counter

// ============================================
// 🔧 CONFIGURATION - Switch between Local Model and Roboflow API
// ============================================
const USE_LOCAL_MODEL = true;  // ← Change to false to use Roboflow API

// Local backend configuration
const LOCAL_BACKEND_URL = 'http://localhost:8000/detect';

// Roboflow API configuration
//const ROBOFLOW_API_KEY = 'us5nPRXtK3HK3V4fF1DC';
const ROBOFLOW_API_KEY = 'q24xwCzSweo8XFUmGSqn';
const ROBOFLOW_MODEL_ENDPOINT = 'https://serverless.roboflow.com/pill-count-frdxu/4';
//const ROBOFLOW_MODEL_ENDPOINT = 'https://detect.roboflow.com/pill-detection-eye/6';
//const ROBOFLOW_MODEL_ENDPOINT = 'https://detect.roboflow.com/pill-detection-eye/6?api_key=us5nPRXtK3HK3V4fF1DC&confidence=0.10&overlap=0.70';

/**
 * Validates and compresses image file before processing
 * @param {File} file - The image file to validate and compress
 * @returns {Promise<File>} - Validated (and possibly compressed) image file
 */
export const validateAndCompressImage = async (file) => {
    // Validate file exists
    if (!file) {
        throw new Error('No file provided');
    }

    // Validate file type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
        throw new Error('Invalid file type. Please use JPEG, PNG, or WebP images.');
    }

    // Max file size: 10MB
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
        throw new Error('File too large. Maximum size is 10MB.');
    }

    // If file is larger than 2MB, compress it
    const compressionThreshold = 2 * 1024 * 1024;
    if (file.size > compressionThreshold) {
        return await compressImage(file);
    }

    return file;
};

/**
 * Compresses an image file to reduce size
 * @param {File} file - The image file to compress
 * @returns {Promise<File>} - Compressed image file
 */
const compressImage = async (file) => {
    return new Promise((resolve, reject) => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const img = new Image();

        img.onload = () => {
            // Calculate new dimensions (max 1920px on longest side)
            let { width, height } = img;
            const maxDimension = 1920;

            if (width > maxDimension || height > maxDimension) {
                if (width > height) {
                    height = (height / width) * maxDimension;
                    width = maxDimension;
                } else {
                    width = (width / height) * maxDimension;
                    height = maxDimension;
                }
            }

            canvas.width = width;
            canvas.height = height;
            ctx.drawImage(img, 0, 0, width, height);

            canvas.toBlob(
                (blob) => {
                    if (blob) {
                        const compressedFile = new File([blob], file.name, {
                            type: 'image/jpeg',
                            lastModified: Date.now()
                        });
                        console.log(`Compressed: ${(file.size / 1024).toFixed(0)}KB → ${(compressedFile.size / 1024).toFixed(0)}KB`);
                        resolve(compressedFile);
                    } else {
                        reject(new Error('Failed to compress image'));
                    }
                },
                'image/jpeg',
                0.85
            );
        };

        img.onerror = () => reject(new Error('Failed to load image for compression'));
        img.src = URL.createObjectURL(file);
    });
};

/**
 * Converts a file to base64 string
 */
const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const base64 = reader.result;
            // Remove data URL prefix if present
            const base64Data = base64.split(',')[1] || base64;
            resolve(base64Data);
        };
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
    });
};

/**
 * Calls LOCAL YOLO backend for pill detection
 */
const callLocalBackend = async (imageFile, onProgress) => {
    if (onProgress) onProgress(0.3);

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🌐 CALLING LOCAL YOLO API at', new Date().toLocaleTimeString());
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🌐 Endpoint:', LOCAL_BACKEND_URL);
    console.log('📏 Image Size:', `${(imageFile.size / 1024).toFixed(2)} KB`);

    try {
        // Create FormData for file upload
        const formData = new FormData();
        formData.append('file', imageFile);

        const response = await fetch(LOCAL_BACKEND_URL, {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error(`API request failed: ${response.status}`);
        }

        if (onProgress) onProgress(0.7);

        const data = await response.json();

        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('🔬 LOCAL MODEL RESPONSE');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('📊 Full Response:', data);
        console.log('🔢 Detection Count:', data?.count || 0);
        console.log('⚡ Inference Time:', data?.inference_time_ms ? `${data.inference_time_ms}ms` : 'N/A');

        if (data?.detections) {
            console.log('🎯 Detection Details:');
            data.detections.forEach((det, idx) => {
                console.log(
                    `  [${idx + 1}] Conf: ${(det.confidence * 100).toFixed(1)}% | ` +
                    `Size: ${det.width.toFixed(0)}x${det.height.toFixed(0)} | ` +
                    `Pos: (${det.x.toFixed(0)}, ${det.y.toFixed(0)})`
                );
            });
        }

        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');


        if (onProgress) onProgress(1.0);

        return data;
    } catch (error) {
        console.error('❌ Local backend error:', error);
        throw new Error('Failed to analyze image. Make sure the local backend is running at http://localhost:8000');
    }
};

/**
 * Calls Roboflow API for pill detection
 */
const callRoboflowAPI = async (base64Data, onProgress) => {
    if (onProgress) onProgress(0.3);

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('💰 CALLING ROBOFLOW API at', new Date().toLocaleTimeString(), '← CHARGES PER CALL!');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🌐 Endpoint:', ROBOFLOW_MODEL_ENDPOINT);
    console.log('📏 Base64 Data Size:', `${(base64Data.length / 1024).toFixed(2)} KB`);

    try {
        const url = `${ROBOFLOW_MODEL_ENDPOINT}?api_key=${ROBOFLOW_API_KEY}&confidence=0.48&overlap=0.50`;
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: base64Data
        });

        if (!response.ok) {
            throw new Error(`API request failed: ${response.status}`);
        }

        if (onProgress) onProgress(0.7);

        const data = await response.json();

        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('🔬 ROBOFLOW API RESPONSE');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('📊 Full Response:', data);
        console.log('🔢 Detection Count:', data?.predictions?.length || 0);

        if (data?.predictions) {
            console.log('🎯 Predictions Detail:');
            data.predictions.forEach((pred, idx) => {
                console.log(`  [${idx + 1}] Conf: ${(pred.confidence * 100).toFixed(1)}% | ` +
                    `Size: ${pred.width.toFixed(0)}x${pred.height.toFixed(0)} | ` +
                    `Pos: (${pred.x.toFixed(0)}, ${pred.y.toFixed(0)})`);
            });
        }
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

        if (onProgress) onProgress(1.0);

        return data;
    } catch (error) {
        console.error('❌ Roboflow API error:', error);
        throw new Error('Failed to analyze image. Please check your internet connection and try again.');
    }
};

/**
 * Processes image using Roboflow API and returns results
 */
export const processAndDisplayImage = async (imageFile, onProgress) => {
    try {
        // Report progress
        if (onProgress) onProgress(10, 'Loading image...');

        // Create object URL for original image display
        const originalImageUrl = URL.createObjectURL(imageFile);

        // Load image to get dimensions
        const img = new Image();
        img.src = originalImageUrl;

        await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = () => reject(new Error('Failed to load image'));
            setTimeout(() => reject(new Error('Image loading timeout')), 15000);
        });

        if (onProgress) onProgress(30, 'Preparing for analysis...');

        const originalWidth = img.naturalWidth;
        const originalHeight = img.naturalHeight;

        console.log(`Original image dimensions: ${originalWidth}x${originalHeight}`);

        if (onProgress) onProgress(50, 'Detecting pills...');

        // Choose API based on toggle
        let apiResult;
        if (USE_LOCAL_MODEL) {
            // console.log('🎯 Using LOCAL YOLO MODEL');
            apiResult = await callLocalBackend(imageFile, (progress) => {
                if (onProgress) onProgress(50 + progress * 40, 'Detecting pills...');
            });
        } else {
            // console.log('🎯 Using ROBOFLOW API');
            // Convert file to base64 for Roboflow API
            const base64Data = await fileToBase64(imageFile);
            apiResult = await callRoboflowAPI(base64Data, (progress) => {
                if (onProgress) onProgress(50 + progress * 40, 'Detecting pills...');
            });
        }

        if (onProgress) onProgress(90, 'Finalizing results...');

        // Process detections based on which API was used
        let detections = [];

        if (USE_LOCAL_MODEL) {
            // Local YOLO backend returns detections in corner-based format
            if (apiResult?.detections && Array.isArray(apiResult.detections)) {
                console.log('=== DETECTIONS FROM LOCAL YOLO ===');
                console.log(`📊 COUNT: ${apiResult.detections.length} pills (before confidence filter)`);

                // Filter detections with confidence >= 0.48 (48%) to match Roboflow API
                detections = apiResult.detections
                    //.filter(d => d.confidence >= 0.48)
                    .map(d => ({
                        x: d.x,
                        y: d.y,
                        width: d.width,
                        height: d.height,
                        confidence: d.confidence,
                        class: d.class || 'pill'
                    }));

                console.log(`📊 COUNT: ${detections.length} pills (after 48% confidence filter)`);
            }
        } else {
            // Roboflow API returns predictions in center-based format
            if (apiResult?.predictions && Array.isArray(apiResult.predictions)) {
                // console.log('=== DETECTIONS FROM ROBOFLOW ===');
                // console.log(`📊 COUNT: ${apiResult.predictions.length} pills`);

                // Convert from center coordinates to top-left corner
                detections = apiResult.predictions.map(p => ({
                    x: p.x - (p.width / 2),
                    y: p.y - (p.height / 2),
                    width: p.width,
                    height: p.height,
                    confidence: p.confidence,
                    class: p.class || 'pill'
                }));
            }
        }

        // console.log(`✅ FINAL COUNT: ${detections.length} pills`);
        // console.log('================================');

        if (onProgress) onProgress(100, 'Complete!');

        return {
            originalImageUrl,
            originalWidth,
            originalHeight,
            detections,
            pillCount: detections.length,
            timestamp: new Date().toISOString()
        };

    } catch (error) {
        console.error('Image processing error:', error);
        throw error;
    }
};

/**
 * Error handler with user-friendly messages
 */
export const getErrorMessage = (error) => {
    const errorMessages = {
        'api request failed': 'Could not connect to detection service. Please check your internet connection.',
        'failed to analyze': 'Failed to analyze the image. Please try again.',
        'timeout': 'Processing took too long. Please try again.',
        'failed to load': 'Could not load the image. Please try again.',
        'file too large': 'Image file is too large. Maximum size is 10MB.',
        'invalid file type': 'Invalid file type. Please use JPEG, PNG, or WebP images.',
    };

    const errorText = error.message.toLowerCase();

    for (const [key, message] of Object.entries(errorMessages)) {
        if (errorText.includes(key)) {
            return message;
        }
    }

    return 'An error occurred while processing the image. Please try again.';
};
