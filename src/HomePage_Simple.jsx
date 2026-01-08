// HomePage_Simple.jsx
// Feature #1: Quick Count Card - Launches camera for pill counting

import React from 'react';
import './HomePage_Simple.css';

const HomePage = ({ onQuickCount, recentHistory = [] }) => {
  const handleQuickCountClick = () => {
    // Call the camera/capture function that already exists in your app
    if (onQuickCount) {
      onQuickCount();
    }
    console.log('Quick Count clicked - launching camera');
  };

  const handleUserGuideClick = () => {
    // Open PDF in new tab
    window.open('/CountRX_Quick_User_Guide.pdf', '_blank');
  };

  return (
    <div className="simple-home-page">
      {/* Header - Simple logo */}
      <header className="simple-header">
        <div className="logo">
          <span className="logo-count">Count</span>
          <span className="logo-rx">Rx</span>
        </div>
      </header>

      {/* Main Content */}
      <div className="main-content">
        {/*<h2 className="welcome-text">AI-Powered Pill Counting. Fast. Accurate. Auditable.</h2>*/}

        <h2 className="welcome-text">
  AI-Powered Pill Counting<br />
  <span className="tagline-small">Fast. Accurate. Auditable.</span>
</h2>

        {/* Quick Count Card - Large and centered */}
        <button
          className="quick-count-card-prominent"
          onClick={handleQuickCountClick}
        >
          <div className="card-content-centered">
            <h3 className="card-title-large">Quick Count</h3>
            <p className="card-subtitle-large">Tap to start counting</p>

            {/* Large Pill Icon */}
            <div className="pill-icon-large">
              <svg width="100" height="100" viewBox="0 0 80 80" fill="none">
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
            </div>
          </div>
        </button>

        {/* Recent History Section - Smaller */}
        {recentHistory.length > 0 && (
          <div className="recent-history-section-small">
            <div className="section-header-small">
              <h3 className="section-title-small">Recent History</h3>
              <button className="view-more-small">View More</button>
            </div>
            <div className="history-grid-small">
              {recentHistory.map((item) => (
                <div key={item.id} className="history-item-small">
                  <img src={item.thumbDataUrl} alt={`${item.pillCount} pills`} />
                  <div className="history-badge-small">{item.pillCount}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Navigation - 3 items with User Guide in center */}
      <div className="bottom-nav">
        <button className="nav-item active">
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
  );
};

export default HomePage;
