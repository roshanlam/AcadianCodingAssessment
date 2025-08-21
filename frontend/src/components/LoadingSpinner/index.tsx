import React from "react";
import "./LoadingSpinner.css";

interface LoadingSpinnerProps {
  size?: "small" | "medium" | "large";
  message?: string;
  fullScreen?: boolean;
}

const sizes = {
  small: 18,
  medium: 28,
  large: 40,
} as const;

const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = "medium",
  message = "Loading…",
  fullScreen = false,
}) => {
  const containerClass = fullScreen
    ? "loadingContainer loadingFullscreen"
    : "loadingContainer";
  const px = sizes[size];

  return (
    <div
      className={containerClass}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="loadingContent">
        <div
          className={`spinner spinner-${size}`}
          style={{ width: px, height: px }}
          aria-hidden
        >
          <div className="spinnerRing"></div>
          <div className="spinnerRing"></div>
          <div className="spinnerRing"></div>
          <div className="spinnerRing"></div>
        </div>
        {message ? <p className="loadingMessage">{message}</p> : null}
      </div>
    </div>
  );
};

export default React.memo(LoadingSpinner);
