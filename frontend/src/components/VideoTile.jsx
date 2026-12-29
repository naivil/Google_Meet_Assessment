import { useEffect, useRef } from "react";

export default function VideoTile({
  stream,
  name,
  isLocal = false,
  micOn = true,
  camOn = true,
  handRaised = false,
  isScreenSharing = false,
  isPinned = false,
  onTogglePin,
}) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream, camOn, isScreenSharing]);

  const showVideo = Boolean(stream) && (camOn || isScreenSharing);

  return (
    <div className={`video-tile ${handRaised ? "hand-raised" : ""}`}>
      {showVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className={`${isLocal && !isScreenSharing ? "mirror" : ""} ${
            isScreenSharing ? "contain-video" : ""
          }`}
        />
      ) : (
        <>
          {/* Keep audio alive for remote peer even when their camera is off */}
          {!isLocal && stream && (
            <video ref={videoRef} autoPlay playsInline className="d-none" />
          )}
          <div className="d-flex flex-column align-items-center justify-content-center gap-2">
            <div className="avatar-lg">{(name || "U").charAt(0).toUpperCase()}</div>
            <span className="small text-secondary">Camera is off</span>
          </div>
        </>
      )}

      {handRaised && (
        <div className="hand-badge">
          <i className="bi bi-hand-index-thumb-fill me-1"></i>Hand Raised
        </div>
      )}

      {onTogglePin && (
        <div className="video-top-actions">
          <button
            type="button"
            className={`btn btn-sm ${isPinned ? "btn-primary" : "btn-dark bg-opacity-75"}`}
            onClick={onTogglePin}
            title={isPinned ? "Unpin" : "Pin to main stage"}
          >
            <i className={`bi ${isPinned ? "bi-pin-angle-fill" : "bi-pin-angle"}`}></i>
          </button>
        </div>
      )}

      <div className="video-label">
        {!micOn && <i className="bi bi-mic-mute-fill text-danger"></i>}
        <span>
          {name}
          {isLocal ? " (You)" : ""}
          {isScreenSharing ? " — Presenting" : ""}
        </span>
      </div>
    </div>
  );
}
