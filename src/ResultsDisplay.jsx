// ResultsDisplay_IMG_SOLUTION.jsx
// DEFINITIVE SOLUTION - Uses <img> instead of <canvas> for display
// This fixes the iPhone display issue by avoiding canvas scaling problems

import React, { useEffect, useState } from 'react';
import BottomNav from './BottomNav';

const ResultsDisplay = ({
  originalImageUrl,
  detections,
  pillCount,
  originalWidth,
  originalHeight,
  onRetake,
  onSave,
  onBack
}) => {
  const [displayImageUrl, setDisplayImageUrl] = useState(null);
  const [isProcessing, setIsProcessing] = useState(true);

  useEffect(() => {
    if (!originalImageUrl || !detections) return;

    setIsProcessing(true);

    // Create canvas offscreen (not displayed)
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    img.onload = () => {
      // Set canvas to FULL original dimensions
      canvas.width = originalWidth;
      canvas.height = originalHeight;

      // Draw original image at full size
      ctx.drawImage(img, 0, 0, originalWidth, originalHeight);

      // Draw detections
      detections.forEach((detection, index) => {
        // Calculate center of pill
        const centerX = detection.x + detection.width / 2;
        const centerY = detection.y + detection.height / 2;

        // RESPONSIVE font sizing - smaller to prevent overlap
        const isMobile = window.innerWidth < 768;
        const fontDivisor = isMobile ? 35 : 70; // Reduced size for both
        const fontSize = Math.max(18, originalWidth / fontDivisor);

        ctx.font = `bold ${fontSize}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const text = (index + 1).toString();

        // White outline for visibility - thicker for mobile
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = Math.max(isMobile ? 8 : 5, fontSize / 15);
        ctx.strokeText(text, centerX, centerY);

        // Black number
        ctx.fillStyle = '#000000';
        ctx.fillText(text, centerX, centerY);
      });

      // Convert canvas to blob and create URL
      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob);
          setDisplayImageUrl(url);
          setIsProcessing(false);
        }
      }, 'image/jpeg', 0.95);
    };

    img.onerror = () => {
      console.error('Failed to load image');
      setIsProcessing(false);
    };

    img.src = originalImageUrl;

    // Cleanup
    return () => {
      if (displayImageUrl) {
        URL.revokeObjectURL(displayImageUrl);
      }
    };
  }, [originalImageUrl, detections, originalWidth, originalHeight]);

  const handleDownload = () => {
    if (!displayImageUrl) return;

    const link = document.createElement('a');
    link.href = displayImageUrl;
    link.download = `pill-count-${pillCount}.jpg`;
    link.click();
  };

  const handleShare = async () => {
    if (!displayImageUrl) return;

    try {
      const response = await fetch(displayImageUrl);
      const blob = await response.blob();
      const file = new File([blob], `pill-count-${pillCount}.jpg`, { type: 'image/jpeg' });

      if (navigator.share && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'Pill Count Results',
          text: `Counted ${pillCount} pills`
        });
      } else {
        handleDownload();
      }
    } catch (error) {
      console.error('Share failed:', error);
      handleDownload();
    }
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      minHeight: '-webkit-fill-available',
      width: '100vw',
      overflow: 'hidden',
      background: '#ffffff'
    }}>
      {/* Header - Horizontal Pill Count Badge */}
      <div style={{
        flexShrink: 0,
        padding: '12px 15px',
        paddingTop: 'max(env(safe-area-inset-top, 0px), 12px)',
        background: 'transparent',
        display: 'flex',
        justifyContent: 'center'
      }}>
        <div style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '12px',
          padding: '12px 24px',
          background: '#00d9a3',
          borderRadius: '50px',
          color: 'white',
          minWidth: '160px',
          height: '56px',
          boxShadow: '0 2px 8px rgba(0, 217, 163, 0.3)'
        }}>
          <span style={{
            fontSize: 'clamp(28px, 5vw, 36px)',
            fontWeight: 'bold',
            lineHeight: 1
          }}>
            {pillCount}
          </span>
          <span style={{
            fontSize: 'clamp(12px, 2.5vw, 14px)',
            textTransform: 'uppercase',
            letterSpacing: '1px',
            fontWeight: '600'
          }}>
            PILLS
          </span>
        </div>

      </div>

      {/* Image Container */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        WebkitOverflowScrolling: 'touch',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        padding: '10px',
        paddingBottom: '100px',
        minHeight: 0
      }}>
        {isProcessing ? (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '15px',
            padding: '40px',
            background: 'rgba(255, 255, 255, 0.9)',
            borderRadius: '15px',
            marginTop: '50px'
          }}>
            <div style={{
              width: '40px',
              height: '40px',
              border: '4px solid #f3f3f3',
              borderTop: '4px solid #667eea',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite'
            }} />
            <p style={{ margin: 0, fontSize: '14px', color: '#666' }}>
              Rendering results...
            </p>
          </div>
        ) : displayImageUrl ? (
          <img
            src={displayImageUrl}
            alt="Pill detection results"
            style={{
              width: '100%',
              maxWidth: '100%',
              height: 'auto',
              display: 'block',
              borderRadius: '10px',
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3)',
              objectFit: 'contain'
            }}
          />
        ) : (
          <div style={{
            padding: '40px',
            background: 'rgba(255, 255, 255, 0.9)',
            borderRadius: '15px',
            textAlign: 'center'
          }}>
            <p style={{ color: '#f44336', fontWeight: 'bold' }}>
              Failed to load results
            </p>
          </div>
        )}
      </div>

      {/* Bottom Navigation */}
      <BottomNav
        onHome={onBack || (() => window.history.back())}
        onAction={onRetake}
        actionIcon="📸"
        actionLabel="Retake Photo"
        onSettings={() => alert('Settings coming soon!')}
        showAction={true}
      />

      {/* Tips - hidden */}
      <div style={{
        display: 'none'
      }}>
        <details style={{ padding: '12px 15px' }}>
          <summary style={{
            cursor: 'pointer',
            fontWeight: '600',
            color: '#667eea',
            listStyle: 'none',
            WebkitTapHighlightColor: 'transparent'
          }}>
            💡 Tips for Better Results
          </summary>
          <ul style={{
            margin: '10px 0 0 0',
            paddingLeft: '20px',
            fontSize: '14px',
            color: '#555'
          }}>
            <li>Ensure good lighting</li>
            <li>Use a contrasting background</li>
            <li>Keep pills well-separated</li>
            <li>Hold camera steady</li>
            <li>Avoid shadows over pills</li>
          </ul>
        </details>
      </div>

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default ResultsDisplay;
