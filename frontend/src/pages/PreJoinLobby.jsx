import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { fetchMeetingDetailsThunk, setLobbyPrefs } from "../redux/meetingSlice";

export default function PreJoinLobby() {
  const { roomCode } = useParams();
  const { user } = useSelector((state) => state.auth);
  const { currentMeeting } = useSelector((state) => state.meeting);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [permissionError, setPermissionError] = useState("");

  useEffect(() => {
    dispatch(fetchMeetingDetailsThunk(roomCode));

    let active = true;
    const initPreview = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        setPermissionError(
          "Could not access camera or microphone. Check browser permissions before joining."
        );
        setCamOn(false);
        setMicOn(false);
      }
    };

    initPreview();

    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [roomCode, dispatch]);

  const toggleMic = () => {
    const audioTrack = streamRef.current?.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !micOn;
      setMicOn(!micOn);
    }
  };

  const toggleCam = () => {
    const videoTrack = streamRef.current?.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !camOn;
      setCamOn(!camOn);
    }
  };

  const handleJoinNow = () => {
    dispatch(setLobbyPrefs({ micOn, camOn }));
    streamRef.current?.getTracks().forEach((t) => t.stop());
    navigate(`/meet/${roomCode}`);
  };

  const copyLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/lobby/${roomCode}`);
    toast.success("Meeting link copied!");
  };

  return (
    <div className="container page-min-height d-flex align-items-center py-5">
      <div className="row align-items-center g-5 w-100">
        {/* Camera Preview */}
        <div className="col-lg-7">
          <div className="lobby-preview-box shadow">
            {camOn && !permissionError ? (
              <video ref={videoRef} autoPlay muted playsInline />
            ) : (
              <div className="w-100 h-100 d-flex flex-column align-items-center justify-content-center text-white">
                <div className="avatar-lg mb-2">
                  {user?.name?.charAt(0).toUpperCase()}
                </div>
                <span className="small text-secondary">Camera is off</span>
              </div>
            )}

            <div className="position-absolute bottom-0 start-50 translate-middle-x mb-3 d-flex gap-3">
              <button
                type="button"
                className={`btn meet-ctrl-btn ${
                  micOn ? "meet-ctrl-dark" : "meet-ctrl-danger"
                }`}
                onClick={toggleMic}
                title={micOn ? "Mute Mic" : "Unmute Mic"}
              >
                <i className={`bi ${micOn ? "bi-mic-fill" : "bi-mic-mute-fill"}`}></i>
              </button>

              <button
                type="button"
                className={`btn meet-ctrl-btn ${
                  camOn ? "meet-ctrl-dark" : "meet-ctrl-danger"
                }`}
                onClick={toggleCam}
                title={camOn ? "Turn Camera Off" : "Turn Camera On"}
              >
                <i
                  className={`bi ${
                    camOn ? "bi-camera-video-fill" : "bi-camera-video-off-fill"
                  }`}
                ></i>
              </button>
            </div>
          </div>

          {permissionError && (
            <div className="alert alert-warning mt-3 small mb-0">
              <i className="bi bi-exclamation-circle me-2"></i>
              {permissionError}
            </div>
          )}
        </div>

        {/* Join Details */}
        <div className="col-lg-5 text-center text-lg-start">
          <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-2 mb-3">
            Ready to join?
          </span>
          <h2 className="fw-bold mb-2">
            {currentMeeting?.title || `Meeting (${roomCode})`}
          </h2>
          <p className="text-muted small mb-4">
            Room code: <code className="fs-6">{roomCode}</code>
          </p>

          <div className="d-flex flex-wrap gap-2 justify-content-center justify-content-lg-start">
            <button
              className="btn btn-primary btn-lg rounded-pill px-5 fw-semibold"
              onClick={handleJoinNow}
            >
              Join Now
            </button>
            <button
              className="btn btn-outline-secondary btn-lg rounded-pill px-4"
              onClick={copyLink}
            >
              <i className="bi bi-link-45deg me-1"></i>Copy Link
            </button>
          </div>

          <button
            className="btn btn-link text-muted small mt-3 p-0 text-decoration-none"
            onClick={() => navigate("/home")}
          >
            <i className="bi bi-arrow-left me-1"></i>Back to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
