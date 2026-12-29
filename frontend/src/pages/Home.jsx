import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  createMeetingThunk,
  fetchMeetingHistoryThunk,
} from "../redux/meetingSlice";
import { connectSocket } from "../services/socket";

export default function Home() {
  const { user } = useSelector((state) => state.auth);
  const { history, loading } = useSelector((state) => state.meeting);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [joinInput, setJoinInput] = useState("");
  const [meetingTitle, setMeetingTitle] = useState("");
  const [showTitleInput, setShowTitleInput] = useState(false);

  useEffect(() => {
    if (user) {
      connectSocket(user._id);
      dispatch(fetchMeetingHistoryThunk());
    }
  }, [user, dispatch]);

  const handleCreateMeeting = async (e) => {
    e?.preventDefault();
    const result = await dispatch(createMeetingThunk(meetingTitle || "Instant Meeting"));
    if (createMeetingThunk.fulfilled.match(result)) {
      const code = result.payload.roomCode;
      toast.success(`Meeting ${code} created!`);
      navigate(`/lobby/${code}`);
    } else {
      toast.error(result.payload || "Could not create meeting");
    }
  };

  const extractRoomCode = (input) => {
    const trimmed = input.trim();
    const match = trimmed.match(/(?:lobby|meet)\/([a-zA-Z0-9_-]+)/i);
    return match ? match[1].toLowerCase() : trimmed.toLowerCase();
  };

  const handleJoinMeeting = (e) => {
    e.preventDefault();
    const code = extractRoomCode(joinInput);
    if (!code) {
      toast.error("Please enter a valid room code or meeting link");
      return;
    }
    navigate(`/lobby/${code}`);
  };

  const copyInviteLink = (roomCode) => {
    const link = `${window.location.origin}/lobby/${roomCode}`;
    navigator.clipboard.writeText(link);
    toast.success("Meeting link copied to clipboard!");
  };

  return (
    <div className="container py-5 page-min-height">
      <div className="row align-items-center g-5 mb-5">
        {/* Left: Create or Join */}
        <div className="col-lg-6">
          <h1 className="display-5 fw-bold mb-3">
            Hi {user?.name?.split(" ")[0]}, ready to meet?
          </h1>
          <p className="text-muted lead mb-4">
            Start a new video meeting instantly or enter a room code shared by your team.
          </p>

          <div className="d-flex flex-wrap gap-3 align-items-center mb-3">
            <button
              className="btn btn-primary btn-lg px-4 fw-semibold"
              onClick={handleCreateMeeting}
              disabled={loading}
            >
              <i className="bi bi-camera-video-fill me-2"></i>
              {loading ? "Creating..." : "New Meeting"}
            </button>

            <button
              type="button"
              className="btn btn-outline-secondary btn-lg"
              onClick={() => setShowTitleInput((v) => !v)}
            >
              <i className="bi bi-pencil-square me-2"></i>Custom Title
            </button>
          </div>

          {showTitleInput && (
            <form
              onSubmit={handleCreateMeeting}
              className="card border p-3 mb-3 bg-body-tertiary rounded-3"
            >
              <label className="form-label small fw-semibold">Meeting Title</label>
              <div className="input-group">
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g., Sprint Standup, Project Demo"
                  value={meetingTitle}
                  onChange={(e) => setMeetingTitle(e.target.value)}
                />
                <button className="btn btn-primary" disabled={loading}>
                  Create &amp; Start
                </button>
              </div>
            </form>
          )}

          <hr className="my-4" />

          <form onSubmit={handleJoinMeeting} className="d-flex flex-column flex-sm-row gap-2">
            <div className="input-group input-group-lg">
              <span className="input-group-text bg-body">
                <i className="bi bi-keyboard"></i>
              </span>
              <input
                type="text"
                className="form-control"
                placeholder="Enter a code or link (e.g. abc-defg-hij)"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="btn btn-outline-primary btn-lg px-4 fw-semibold"
              disabled={!joinInput.trim()}
            >
              Join
            </button>
          </form>
        </div>

        {/* Right: Quick Tips Card */}
        <div className="col-lg-6">
          <div className="hero-card border p-4 p-md-5 text-center shadow-sm">
            <i className="bi bi-people-fill display-2 text-primary mb-3 d-block"></i>
            <h4 className="fw-bold mb-2">Get a link you can share</h4>
            <p className="text-muted small mb-0">
              Click <strong>New Meeting</strong> to generate a unique room code. Share the
              code or link with anyone to start an instant WebRTC audio/video call with
              screen sharing and live chat.
            </p>
          </div>
        </div>
      </div>

      {/* Recent Meetings History */}
      <div className="card border shadow-sm rounded-4 overflow-hidden">
        <div className="card-header bg-body-tertiary py-3 px-4 d-flex justify-content-between align-items-center">
          <h5 className="mb-0 fw-bold">
            <i className="bi bi-clock-history me-2 text-primary"></i>
            Recent Meetings
          </h5>
          <span className="badge text-bg-secondary">{history.length} total</span>
        </div>

        <div className="table-responsive">
          {history.length === 0 ? (
            <div className="text-center text-muted py-5">
              <i className="bi bi-calendar-x fs-1 d-block mb-2 opacity-50"></i>
              <p className="mb-0 small">
                No recent meetings yet. Create your first meeting above!
              </p>
            </div>
          ) : (
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-4">Title</th>
                  <th>Room Code</th>
                  <th>Host</th>
                  <th>Date</th>
                  <th className="text-end pe-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {history.map((m) => (
                  <tr key={m._id}>
                    <td className="ps-4 fw-semibold">{m.title}</td>
                    <td>
                      <code className="px-2 py-1 rounded bg-body-secondary">
                        {m.roomCode}
                      </code>
                    </td>
                    <td className="small">{m.host?.name || "You"}</td>
                    <td className="small text-muted">
                      {new Date(m.createdAt).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="text-end pe-4">
                      <div className="btn-group btn-group-sm">
                        <button
                          className="btn btn-outline-secondary"
                          onClick={() => copyInviteLink(m.roomCode)}
                          title="Copy Invite Link"
                        >
                          <i className="bi bi-link-45deg"></i> Copy
                        </button>
                        <button
                          className="btn btn-primary"
                          onClick={() => navigate(`/lobby/${m.roomCode}`)}
                        >
                          Rejoin
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
