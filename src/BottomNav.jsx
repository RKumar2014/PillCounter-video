import React from 'react';
import './BottomNav.css';

const BottomNav = ({ onHome, onAction, actionIcon, actionLabel, onSettings, showAction = true }) => {
    return (
        <div className="bottom-nav">
            <button
                onClick={onHome}
                className="nav-btn"
                aria-label="Home"
            >
                🏠
            </button>

            {showAction && (
                <button
                    onClick={onAction}
                    className={`nav-btn nav-btn-action ${actionLabel === 'Stop' ? 'nav-btn-action-stop' : ''}`}
                    aria-label={actionLabel}
                >
                    {actionIcon}
                </button>
            )}

            <button
                onClick={onSettings}
                className="nav-btn"
                aria-label="Settings"
            >
                ⚙️
            </button>
        </div>
    );
};

export default BottomNav;
