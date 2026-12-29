import { Link } from "react-router-dom";
import { useSelector } from "react-redux";

export default function Landing() {
  const { user } = useSelector((state) => state.auth);

  return (
    <div className="page-min-height d-flex flex-column justify-content-between">
      {/* Hero Section */}
      <section className="container py-5 my-md-4">
        <div className="row align-items-center g-5">
          <div className="col-lg-6">
            <span className="badge bg-primary-subtle text-primary px-3 py-2 rounded-pill mb-3 fw-semibold">
              <i className="bi bi-shield-check me-1"></i>
              Real-Time WebRTC Video Conferencing
            </span>
            <h1 className="display-4 fw-bold lh-sm mb-3">
              Video calls and meetings for everyone.
            </h1>
            <p className="lead text-muted mb-4">
              Connect, collaborate, and celebrate from anywhere with MeetSync. Enjoy HD
              peer-to-peer audio and video, one-click screen sharing, and persistent
              in-meeting chat.
            </p>

            <div className="d-flex flex-wrap gap-3">
              {user ? (
                <Link to="/home" className="btn btn-primary btn-lg px-4 fw-semibold">
                  <i className="bi bi-camera-video-fill me-2"></i>Go to Dashboard
                </Link>
              ) : (
                <>
                  <Link to="/register" className="btn btn-primary btn-lg px-4 fw-semibold">
                    <i className="bi bi-person-plus-fill me-2"></i>Create Free Account
                  </Link>
                  <Link
                    to="/login"
                    className="btn btn-outline-secondary btn-lg px-4 fw-semibold"
                  >
                    Sign In
                  </Link>
                </>
              )}
            </div>

            <div className="d-flex flex-wrap gap-4 mt-4 pt-2 text-muted small">
              <span>
                <i className="bi bi-check-circle-fill text-success me-1"></i>
                Instant Meeting Codes
              </span>
              <span>
                <i className="bi bi-check-circle-fill text-success me-1"></i>
                Screen Sharing
              </span>
              <span>
                <i className="bi bi-check-circle-fill text-success me-1"></i>
                In-Call Live Chat
              </span>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="hero-card border p-4 shadow-sm">
              <div className="row g-3">
                <div className="col-6">
                  <div className="rounded-4 bg-dark text-white p-4 text-center position-relative">
                    <div className="avatar-lg mx-auto mb-2" style={{ width: 64, height: 64, fontSize: "1.4rem" }}>
                      A
                    </div>
                    <div className="small fw-semibold">Host</div>
                    <span className="badge bg-success position-absolute top-0 end-0 m-2">
                      Live
                    </span>
                  </div>
                </div>
                <div className="col-6">
                  <div className="rounded-4 bg-dark text-white p-4 text-center">
                    <div
                      className="avatar-lg mx-auto mb-2"
                      style={{
                        width: 64,
                        height: 64,
                        fontSize: "1.4rem",
                        background: "linear-gradient(135deg, #fbbc04, #ea4335)",
                      }}
                    >
                      R
                    </div>
                    <div className="small fw-semibold">Participant</div>
                  </div>
                </div>
                <div className="col-12">
                  <div className="rounded-4 bg-body border p-3 d-flex align-items-center justify-content-between">
                    <div className="d-flex align-items-center gap-2">
                      <i className="bi bi-display text-primary fs-5"></i>
                      <span className="small fw-semibold">HD Screen Share &amp; Live Chat</span>
                    </div>
                    <div className="d-flex gap-2">
                      <span className="badge rounded-pill text-bg-secondary p-2">
                        <i className="bi bi-mic-fill"></i>
                      </span>
                      <span className="badge rounded-pill text-bg-secondary p-2">
                        <i className="bi bi-camera-video-fill"></i>
                      </span>
                      <span className="badge rounded-pill text-bg-danger p-2">
                        <i className="bi bi-telephone-x-fill"></i>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="bg-body-tertiary border-top py-5">
        <div className="container">
          <div className="row g-4">
            <div className="col-md-4">
              <div className="card h-100 border-0 shadow-sm p-3">
                <div className="card-body">
                  <div className="feature-icon-box bg-primary-subtle text-primary mb-3">
                    <i className="bi bi-camera-video-fill"></i>
                  </div>
                  <h5 className="fw-bold">Live WebRTC Audio &amp; Video</h5>
                  <p className="text-muted small mb-0">
                    Low-latency peer-to-peer video calls with real-time camera/mic controls,
                    pre-join preview lobby, and participant pinning.
                  </p>
                </div>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card h-100 border-0 shadow-sm p-3">
                <div className="card-body">
                  <div className="feature-icon-box bg-success-subtle text-success mb-3">
                    <i className="bi bi-display-fill"></i>
                  </div>
                  <h5 className="fw-bold">One-Click Screen Sharing</h5>
                  <p className="text-muted small mb-0">
                    Present your entire screen, application window, or browser tab seamlessly
                    to everyone in the meeting room.
                  </p>
                </div>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card h-100 border-0 shadow-sm p-3">
                <div className="card-body">
                  <div className="feature-icon-box bg-warning-subtle text-warning mb-3">
                    <i className="bi bi-chat-dots-fill"></i>
                  </div>
                  <h5 className="fw-bold">Persistent In-Meeting Chat</h5>
                  <p className="text-muted small mb-0">
                    Send messages, share links, and react with emojis inside the call — all
                    stored in MongoDB and synced instantly via Socket.IO.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
