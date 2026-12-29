import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { logoutUser, toggleTheme } from "../redux/authSlice";
import { clearCurrentMeeting } from "../redux/meetingSlice";

export default function Navbar() {
  const { user, theme } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000 * 30);
    return () => clearInterval(timer);
  }, []);

  // Hide global navbar inside active full-screen meeting room
  if (location.pathname.startsWith("/meet/")) {
    return null;
  }

  const handleLogout = async () => {
    await dispatch(logoutUser());
    dispatch(clearCurrentMeeting());
    navigate("/login");
  };

  const formattedClock = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  const formattedDate = now.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <nav className="navbar navbar-expand-md border-bottom bg-body px-3 px-md-4 app-nav sticky-top">
      <Link
        className="navbar-brand fw-bold d-flex align-items-center gap-2"
        to={user ? "/home" : "/"}
      >
        <span
          className="d-inline-flex align-items-center justify-content-center rounded-3 bg-primary text-white"
          style={{ width: 34, height: 34 }}
        >
          <i className="bi bi-camera-video-fill"></i>
        </span>
        <span className="fs-5">
          Meet<span className="text-primary">Sync</span>
        </span>
      </Link>

      <div className="ms-auto d-flex align-items-center gap-2 gap-md-3">
        <span className="text-muted small d-none d-lg-inline fw-medium">
          {formattedClock} &bull; {formattedDate}
        </span>

        <button
          className="btn btn-sm btn-outline-secondary rounded-pill px-3"
          onClick={() => dispatch(toggleTheme())}
          title="Switch Light / Dark Theme"
        >
          <i
            className={`bi ${
              theme === "dark" ? "bi-sun-fill text-warning" : "bi-moon-stars-fill"
            }`}
          ></i>
        </button>

        {user ? (
          <>
            <Link
              to="/home"
              className={`btn btn-sm ${
                location.pathname === "/home" ? "btn-primary" : "btn-outline-secondary"
              }`}
            >
              <i className="bi bi-grid-fill me-1"></i>
              <span className="d-none d-sm-inline">Dashboard</span>
            </Link>

            <div className="d-flex align-items-center gap-2 border-start ps-2 ps-md-3">
              <div className="avatar-sm" title={user.email}>
                {user.name.charAt(0).toUpperCase()}
              </div>
              <span className="small fw-semibold d-none d-md-inline">{user.name}</span>
              <button className="btn btn-sm btn-outline-danger" onClick={handleLogout}>
                <i className="bi bi-box-arrow-right me-1"></i>
                <span className="d-none d-sm-inline">Logout</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <Link to="/login" className="btn btn-sm btn-outline-primary px-3">
              Sign In
            </Link>
            <Link to="/register" className="btn btn-sm btn-primary px-3">
              Get Started
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}
