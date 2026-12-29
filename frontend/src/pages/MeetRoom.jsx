import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import EmojiPicker from "emoji-picker-react";
import { toast } from "react-toastify";
import API from "../services/api";
import { connectSocket } from "../services/socket";
import VideoTile from "../components/VideoTile";
import {
  fetchMeetingDetailsThunk,
  addMeetingChatMessage,
} from "../redux/meetingSlice";

const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

const QUICK_REACTIONS = ["👍", "👏", "❤️", "😂", "🔥", "🎉"];

export default function MeetRoom() {
  const { roomCode } = useParams();
  const { user, theme } = useSelector((state) => state.auth);
  const { currentMeeting, chatMessages, lobbyPrefs } = useSelector(
    (state) => state.meeting
  );
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const peersRef = useRef({}); // socketId -> RTCPeerConnection
  const chatBottomRef = useRef(null);

  const [localDisplayStream, setLocalDisplayStream] = useState(null);
  const [remotePeers, setRemotePeers] = useState([]); // [{ socketId, name, stream, micOn, camOn, handRaised, isScreenSharing }]

  const [micOn, setMicOn] = useState(lobbyPrefs.micOn);
  const [camOn, setCamOn] = useState(lobbyPrefs.camOn);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);

  const [activeDrawer, setActiveDrawer] = useState(null); // null | 'chat' | 'people'
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [chatInput, setChatInput] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showReactionsBar, setShowReactionsBar] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState([]);
  const [pinnedId, setPinnedId] = useState(null); // 'local' | socketId | null
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const activeDrawerRef = useRef(activeDrawer);
  useEffect(() => {
    activeDrawerRef.current = activeDrawer;
    if (activeDrawer === "chat") setUnreadChatCount(0);
  }, [activeDrawer]);

  // Call duration timer
  useEffect(() => {
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  // Auto-scroll chat drawer
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, activeDrawer]);

  // Fetch meeting metadata + previous chat history
  useEffect(() => {
    dispatch(fetchMeetingDetailsThunk(roomCode));
  }, [roomCode, dispatch]);

  // Main WebRTC & Socket.IO Lifecycle
  useEffect(() => {
    if (!user) return;
    const socket = connectSocket(user._id);
    let isMounted = true;

    const createPeerConnection = (targetSocketId, peerMeta = {}) => {
      if (peersRef.current[targetSocketId]) {
        peersRef.current[targetSocketId].close();
      }

      const pc = new RTCPeerConnection(ICE_SERVERS);

      localStreamRef.current?.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit("webrtc_ice_candidate", {
            targetSocketId,
            candidate: event.candidate,
          });
        }
      };

      pc.ontrack = (event) => {
        const remoteStream = event.streams[0];
        setRemotePeers((prev) => {
          const exists = prev.find((p) => p.socketId === targetSocketId);
          if (exists) {
            return prev.map((p) =>
              p.socketId === targetSocketId ? { ...p, stream: remoteStream } : p
            );
          }
          return [
            ...prev,
            {
              socketId: targetSocketId,
              name: peerMeta.name || "Participant",
              micOn: peerMeta.micOn ?? true,
              camOn: peerMeta.camOn ?? true,
              handRaised: peerMeta.handRaised ?? false,
              isScreenSharing: peerMeta.isScreenSharing ?? false,
              stream: remoteStream,
            },
          ];
        });
      };

      peersRef.current[targetSocketId] = pc;
      return pc;
    };

    const startMediaAndJoin = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });

        if (!isMounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        // Apply pre-join lobby preferences
        stream.getAudioTracks().forEach((t) => (t.enabled = lobbyPrefs.micOn));
        stream.getVideoTracks().forEach((t) => (t.enabled = lobbyPrefs.camOn));

        localStreamRef.current = stream;
        setLocalDisplayStream(stream);

        socket.emit("join_meet_room", {
          roomCode,
          user: { userId: user._id, name: user.name },
          mediaState: { micOn: lobbyPrefs.micOn, camOn: lobbyPrefs.camOn },
        });
      } catch (err) {
        toast.error("Camera/Microphone permission denied. Joining in listen-only mode.");
        socket.emit("join_meet_room", {
          roomCode,
          user: { userId: user._id, name: user.name },
          mediaState: { micOn: false, camOn: false },
        });
      }
    };

    startMediaAndJoin();

    const onExistingPeers = async (peers) => {
      for (const peer of peers) {
        setRemotePeers((prev) => {
          if (prev.some((p) => p.socketId === peer.socketId)) return prev;
          return [
            ...prev,
            {
              socketId: peer.socketId,
              name: peer.name,
              micOn: peer.micOn,
              camOn: peer.camOn,
              handRaised: peer.handRaised,
              isScreenSharing: peer.isScreenSharing,
              stream: null,
            },
          ];
        });

        const pc = createPeerConnection(peer.socketId, peer);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit("webrtc_offer", {
          targetSocketId: peer.socketId,
          offer,
          caller: {
            name: user.name,
            micOn: lobbyPrefs.micOn,
            camOn: lobbyPrefs.camOn,
          },
        });
      }
    };

    const onPeerJoined = (peer) => {
      toast.info(`${peer.name} joined the meeting`);
      setRemotePeers((prev) => {
        if (prev.some((p) => p.socketId === peer.socketId)) return prev;
        return [...prev, { ...peer, stream: null }];
      });
    };

    const onWebRTCOffer = async ({ fromSocketId, offer, caller }) => {
      const pc = createPeerConnection(fromSocketId, caller);
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit("webrtc_answer", { targetSocketId: fromSocketId, answer });
    };

    const onWebRTCAnswer = async ({ fromSocketId, answer }) => {
      const pc = peersRef.current[fromSocketId];
      if (pc) {
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
      }
    };

    const onIceCandidate = async ({ fromSocketId, candidate }) => {
      const pc = peersRef.current[fromSocketId];
      if (pc && candidate) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
          console.error("ICE error:", err);
        }
      }
    };

    const onPeerStateUpdated = ({ socketId, updates }) => {
      setRemotePeers((prev) =>
        prev.map((p) => (p.socketId === socketId ? { ...p, ...updates } : p))
      );
    };

    const onPeerLeft = ({ socketId, name }) => {
      peersRef.current[socketId]?.close();
      delete peersRef.current[socketId];
      setRemotePeers((prev) => prev.filter((p) => p.socketId !== socketId));
      setPinnedId((prev) => (prev === socketId ? null : prev));
      if (name) toast.info(`${name} left the meeting`);
    };

    const onMeetChatMessage = (msg) => {
      dispatch(addMeetingChatMessage(msg));
      if (activeDrawerRef.current !== "chat" && msg.senderId !== user._id) {
        setUnreadChatCount((c) => c + 1);
      }
    };

    const onReaction = (reaction) => {
      setFloatingReactions((prev) => [...prev, reaction]);
      setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((r) => r.id !== reaction.id));
      }, 3000);
    };

    const onMeetingEndedByHost = () => {
      toast.warning("The host ended the meeting for everyone.");
      navigate("/home");
    };

    socket.on("meet_existing_peers", onExistingPeers);
    socket.on("meet_peer_joined", onPeerJoined);
    socket.on("webrtc_offer", onWebRTCOffer);
    socket.on("webrtc_answer", onWebRTCAnswer);
    socket.on("webrtc_ice_candidate", onIceCandidate);
    socket.on("meet_peer_state_updated", onPeerStateUpdated);
    socket.on("meet_peer_left", onPeerLeft);
    socket.on("meet_chat_message", onMeetChatMessage);
    socket.on("meet_reaction", onReaction);
    socket.on("meeting_ended_by_host", onMeetingEndedByHost);

    return () => {
      isMounted = false;
      socket.emit("leave_meet_room");
      socket.off("meet_existing_peers", onExistingPeers);
      socket.off("meet_peer_joined", onPeerJoined);
      socket.off("webrtc_offer", onWebRTCOffer);
      socket.off("webrtc_answer", onWebRTCAnswer);
      socket.off("webrtc_ice_candidate", onIceCandidate);
      socket.off("meet_peer_state_updated", onPeerStateUpdated);
      socket.off("meet_peer_left", onPeerLeft);
      socket.off("meet_chat_message", onMeetChatMessage);
      socket.off("meet_reaction", onReaction);
      socket.off("meeting_ended_by_host", onMeetingEndedByHost);

      Object.values(peersRef.current).forEach((pc) => pc.close());
      peersRef.current = {};
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [roomCode, user, lobbyPrefs, dispatch, navigate]);

  const emitMediaState = (updates) => {
    const socket = connectSocket(user._id);
    socket.emit("meet_media_state_change", { roomCode, updates });
  };

  const toggleMic = () => {
    const audioTrack = localStreamRef.current?.getAudioTracks()[0];
    if (audioTrack) {
      const next = !micOn;
      audioTrack.enabled = next;
      setMicOn(next);
      emitMediaState({ micOn: next });
    }
  };

  const toggleCam = () => {
    const videoTrack = localStreamRef.current?.getVideoTracks()[0];
    if (videoTrack) {
      const next = !camOn;
      videoTrack.enabled = next;
      setCamOn(next);
      emitMediaState({ camOn: next });
    }
  };

  const stopScreenShare = () => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;

    const camTrack = localStreamRef.current?.getVideoTracks()[0];
    Object.values(peersRef.current).forEach((pc) => {
      const sender = pc.getSenders().find((s) => s.track?.kind === "video");
      if (sender && camTrack) sender.replaceTrack(camTrack);
    });

    setLocalDisplayStream(localStreamRef.current);
    setIsScreenSharing(false);
    emitMediaState({ isScreenSharing: false });
  };

  const toggleScreenShare = async () => {
    if (!isScreenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
        });
        screenStreamRef.current = screenStream;
        const screenTrack = screenStream.getVideoTracks()[0];

        Object.values(peersRef.current).forEach((pc) => {
          const sender = pc.getSenders().find((s) => s.track?.kind === "video");
          if (sender) sender.replaceTrack(screenTrack);
        });

        setLocalDisplayStream(screenStream);
        setIsScreenSharing(true);
        emitMediaState({ isScreenSharing: true });

        screenTrack.onended = () => stopScreenShare();
      } catch (_) {
        // User canceled screen picker
      }
    } else {
      stopScreenShare();
    }
  };

  const toggleHandRaise = () => {
    const next = !handRaised;
    setHandRaised(next);
    emitMediaState({ handRaised: next });
  };

  const sendReaction = (emoji) => {
    const socket = connectSocket(user._id);
    socket.emit("meet_reaction", {
      roomCode,
      emoji,
      senderName: user.name,
    });
    setShowReactionsBar(false);
  };

  const sendChatMessage = (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const socket = connectSocket(user._id);
    socket.emit("meet_chat_message", {
      roomCode,
      senderId: user._id,
      senderName: user.name,
      text: chatInput.trim(),
    });
    setChatInput("");
    setShowEmojiPicker(false);
  };

  const copyMeetingLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/lobby/${roomCode}`);
    toast.success("Meeting invite link copied!");
  };

  const isHost = currentMeeting?.host?._id === user?._id;

  const handleEndForAll = async () => {
    try {
      await API.post(`/meetings/${roomCode}/end`);
    } catch (_) {}
    const socket = connectSocket(user._id);
    socket.emit("host_end_meeting", { roomCode });
    navigate("/home");
  };

  const formatDuration = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  const allTiles = [
    {
      id: "local",
      stream: localDisplayStream,
      name: user?.name || "You",
      isLocal: true,
      micOn,
      camOn,
      handRaised,
      isScreenSharing,
    },
    ...remotePeers.map((p) => ({
      id: p.socketId,
      stream: p.stream,
      name: p.name,
      isLocal: false,
      micOn: p.micOn,
      camOn: p.camOn,
      handRaised: p.handRaised,
      isScreenSharing: p.isScreenSharing,
    })),
  ];

  const pinnedTile = allTiles.find((t) => t.id === pinnedId);
  const unpinnedTiles = allTiles.filter((t) => t.id !== pinnedId);

  return (
    <div className="meet-room-shell">
      {/* Floating Emoji Reactions */}
      <div className="reaction-stage">
        {floatingReactions.map((r) => (
          <div key={r.id} className="reaction-pill">
            <span className="fs-5 me-2">{r.emoji}</span>
            <span className="small">{r.senderName}</span>
          </div>
        ))}
      </div>

      {/* Main Stage + Optional Drawer */}
      <div className="meet-stage">
        <div className="flex-grow-1 min-w-0 h-100 overflow-hidden">
          {pinnedTile ? (
            <div className="meet-spotlight-layout">
              <div className="meet-spotlight-main">
                <VideoTile
                  {...pinnedTile}
                  isPinned={true}
                  onTogglePin={() => setPinnedId(null)}
                />
              </div>
              {unpinnedTiles.length > 0 && (
                <div className="meet-spotlight-strip">
                  {unpinnedTiles.map((tile) => (
                    <VideoTile
                      key={tile.id}
                      {...tile}
                      isPinned={false}
                      onTogglePin={() => setPinnedId(tile.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="meet-grid">
              {allTiles.map((tile) => (
                <VideoTile
                  key={tile.id}
                  {...tile}
                  isPinned={false}
                  onTogglePin={() => setPinnedId(tile.id)}
                />
              ))}
            </div>
          )}
        </div>

        {/* In-Call Chat Drawer */}
        {activeDrawer === "chat" && (
          <div className="meet-drawer bg-body text-body shadow-lg border position-relative">
            <div className="p-3 border-bottom d-flex justify-content-between align-items-center">
              <h6 className="mb-0 fw-bold">
                <i className="bi bi-chat-left-text me-2 text-primary"></i>
                In-Call Messages
              </h6>
              <button
                className="btn-close"
                onClick={() => setActiveDrawer(null)}
              ></button>
            </div>

            <div className="flex-grow-1 overflow-auto p-3 d-flex flex-column gap-3">
              {chatMessages.length === 0 ? (
                <div className="text-center text-muted small my-auto px-3">
                  Messages can be seen by everyone in the meeting and are saved to this
                  meeting room.
                </div>
              ) : (
                chatMessages.map((msg, idx) => {
                  const isMine = msg.senderId === user._id;
                  return (
                    <div
                      key={msg._id || idx}
                      className={`d-flex flex-column ${
                        isMine ? "align-items-end" : "align-items-start"
                      }`}
                    >
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <span className="fw-semibold" style={{ fontSize: "0.78rem" }}>
                          {isMine ? "You" : msg.senderName}
                        </span>
                        <span className="text-muted" style={{ fontSize: "0.7rem" }}>
                          {new Date(msg.createdAt || Date.now()).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <div
                        className={`px-3 py-2 rounded-3 small ${
                          isMine
                            ? "bg-primary text-white"
                            : "bg-body-secondary text-body"
                        }`}
                        style={{ maxWidth: "88%", wordBreak: "break-word" }}
                      >
                        {msg.text}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatBottomRef} />
            </div>

            {showEmojiPicker && (
              <div className="emoji-popover-meet shadow-lg">
                <EmojiPicker
                  height={340}
                  width={300}
                  theme={theme === "dark" ? "dark" : "light"}
                  onEmojiClick={(emojiData) =>
                    setChatInput((prev) => prev + emojiData.emoji)
                  }
                />
              </div>
            )}

            <form
              onSubmit={sendChatMessage}
              className="p-2 border-top d-flex align-items-center gap-2"
            >
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={() => setShowEmojiPicker((v) => !v)}
              >
                <i className="bi bi-emoji-smile"></i>
              </button>
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Send a message..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
              />
              <button type="submit" className="btn btn-sm btn-primary">
                <i className="bi bi-send-fill"></i>
              </button>
            </form>
          </div>
        )}

        {/* Participants Drawer */}
        {activeDrawer === "people" && (
          <div className="meet-drawer bg-body text-body shadow-lg border">
            <div className="p-3 border-bottom d-flex justify-content-between align-items-center">
              <h6 className="mb-0 fw-bold">
                <i className="bi bi-people-fill me-2 text-primary"></i>
                Participants ({allTiles.length})
              </h6>
              <button
                className="btn-close"
                onClick={() => setActiveDrawer(null)}
              ></button>
            </div>

            <div className="p-3 border-bottom">
              <button
                className="btn btn-sm btn-outline-primary w-100"
                onClick={copyMeetingLink}
              >
                <i className="bi bi-person-plus-fill me-2"></i>Copy Invite Link
              </button>
            </div>

            <div className="flex-grow-1 overflow-auto p-3 d-flex flex-column gap-3">
              {allTiles.map((p) => (
                <div
                  key={p.id}
                  className="d-flex align-items-center justify-content-between gap-2"
                >
                  <div className="d-flex align-items-center gap-2 min-w-0">
                    <div className="avatar-sm">
                      {(p.name || "U").charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="small fw-semibold text-truncate">
                        {p.name} {p.isLocal ? "(You)" : ""}
                      </div>
                      {p.isLocal && isHost && (
                        <span className="badge bg-primary-subtle text-primary">Host</span>
                      )}
                    </div>
                  </div>
                  <div className="d-flex align-items-center gap-2 text-muted">
                    {p.handRaised && (
                      <i className="bi bi-hand-index-thumb-fill text-warning"></i>
                    )}
                    <i
                      className={`bi ${
                        p.micOn ? "bi-mic-fill text-success" : "bi-mic-mute-fill text-danger"
                      }`}
                    ></i>
                    <i
                      className={`bi ${
                        p.camOn
                          ? "bi-camera-video-fill text-success"
                          : "bi-camera-video-off-fill text-danger"
                      }`}
                    ></i>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Google Meet Controls Bar */}
      <div className="meet-controls-bar position-relative">
        {/* Left: Timer & Room Code */}
        <div className="d-none d-md-flex align-items-center gap-3">
          <span className="small fw-semibold text-light">
            {formatDuration(elapsedSeconds)}
          </span>
          <span className="text-secondary">|</span>
          <span className="small text-secondary text-truncate" style={{ maxWidth: 160 }}>
            {currentMeeting?.title || roomCode}
          </span>
          <button
            className="btn btn-sm btn-outline-light rounded-pill px-2 py-1"
            onClick={copyMeetingLink}
            title="Copy Meeting Link"
          >
            <code className="text-info me-1">{roomCode}</code>
            <i className="bi bi-clipboard"></i>
          </button>
        </div>

        {/* Center: Primary Call Controls */}
        <div className="d-flex align-items-center gap-2">
          <button
            className={`btn meet-ctrl-btn ${
              micOn ? "meet-ctrl-dark" : "meet-ctrl-danger"
            }`}
            onClick={toggleMic}
            title={micOn ? "Mute Mic" : "Unmute Mic"}
          >
            <i className={`bi ${micOn ? "bi-mic-fill" : "bi-mic-mute-fill"}`}></i>
          </button>

          <button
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

          <button
            className={`btn meet-ctrl-btn ${
              isScreenSharing ? "meet-ctrl-active" : "meet-ctrl-dark"
            }`}
            onClick={toggleScreenShare}
            title={isScreenSharing ? "Stop Presenting" : "Present Screen"}
          >
            <i className="bi bi-display"></i>
          </button>

          <button
            className={`btn meet-ctrl-btn ${
              handRaised ? "meet-ctrl-warning" : "meet-ctrl-dark"
            }`}
            onClick={toggleHandRaise}
            title={handRaised ? "Lower Hand" : "Raise Hand"}
          >
            <i className="bi bi-hand-index-thumb-fill"></i>
          </button>

          <div className="position-relative">
            <button
              className={`btn meet-ctrl-btn ${
                showReactionsBar ? "meet-ctrl-active" : "meet-ctrl-dark"
              }`}
              onClick={() => setShowReactionsBar((v) => !v)}
              title="Send Reaction"
            >
              <i className="bi bi-emoji-smile"></i>
            </button>
            {showReactionsBar && (
              <div
                className="position-absolute bottom-100 start-50 translate-middle-x mb-2 bg-dark border rounded-pill px-2 py-1 d-flex gap-1 shadow-lg"
                style={{ zIndex: 1060 }}
              >
                {QUICK_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    className="btn btn-sm btn-link text-decoration-none fs-5 p-1"
                    onClick={() => sendReaction(emoji)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            className="btn btn-danger rounded-pill px-4 py-2 fw-semibold ms-1"
            onClick={() => navigate("/home")}
            title="Leave Call"
          >
            <i className="bi bi-telephone-x-fill me-md-2"></i>
            <span className="d-none d-md-inline">Leave</span>
          </button>

          {isHost && (
            <button
              className="btn btn-outline-danger btn-sm rounded-pill px-3 d-none d-lg-inline-block"
              onClick={handleEndForAll}
              title="End Meeting for Everyone"
            >
              End All
            </button>
          )}
        </div>

        {/* Right: Participants & Chat Toggles */}
        <div className="d-flex align-items-center gap-2">
          <button
            className={`btn meet-ctrl-btn position-relative ${
              activeDrawer === "people" ? "meet-ctrl-active" : "meet-ctrl-dark"
            }`}
            onClick={() =>
              setActiveDrawer((d) => (d === "people" ? null : "people"))
            }
            title="Participants"
          >
            <i className="bi bi-people-fill"></i>
            <span
              className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-secondary"
              style={{ fontSize: "0.65rem" }}
            >
              {allTiles.length}
            </span>
          </button>

          <button
            className={`btn meet-ctrl-btn position-relative ${
              activeDrawer === "chat" ? "meet-ctrl-active" : "meet-ctrl-dark"
            }`}
            onClick={() => setActiveDrawer((d) => (d === "chat" ? null : "chat"))}
            title="In-Call Chat"
          >
            <i className="bi bi-chat-left-text-fill"></i>
            {unreadChatCount > 0 && (
              <span
                className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger"
                style={{ fontSize: "0.65rem" }}
              >
                {unreadChatCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
