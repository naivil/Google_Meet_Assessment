import User from "../models/User.js";
import MeetingMessage from "../models/MeetingMessage.js";

const onlineUsers = new Map(); // userId -> Set(socketId)
const meetRooms = new Map();   // roomCode -> Map(socketId, { userId, name, micOn, camOn, handRaised, isScreenSharing })

export const initSocket = (io) => {
  io.on("connection", async (socket) => {
    const userId = socket.handshake.auth?.userId;

    if (userId) {
      if (!onlineUsers.has(userId)) {
        onlineUsers.set(userId, new Set());
      }
      onlineUsers.get(userId).add(socket.id);

      try {
        await User.findByIdAndUpdate(userId, { isOnline: true });
      } catch (err) {
        console.error("Online status update error:", err.message);
      }
      io.emit("online_count", onlineUsers.size);
    }

    // Manual logout marks user offline immediately
    socket.on("user_logout", async (uid) => {
      if (uid && onlineUsers.has(uid)) {
        onlineUsers.delete(uid);
        try {
          await User.findByIdAndUpdate(uid, { isOnline: false, lastSeen: new Date() });
        } catch (err) {
          console.error("Logout DB error:", err.message);
        }
        io.emit("online_count", onlineUsers.size);
      }
    });

    // ==================== MEET ROOM JOIN / LEAVE ====================
    socket.on("join_meet_room", ({ roomCode, user, mediaState }) => {
      const normalizedRoom = roomCode.trim().toLowerCase();
      socket.join(normalizedRoom);

      if (!meetRooms.has(normalizedRoom)) {
        meetRooms.set(normalizedRoom, new Map());
      }

      const roomPeers = meetRooms.get(normalizedRoom);

      // Send list of existing participants to the newcomer so they initiate WebRTC offers
      const existingPeers = [];
      roomPeers.forEach((peerInfo, peerSocketId) => {
        if (peerSocketId !== socket.id) {
          existingPeers.push({ socketId: peerSocketId, ...peerInfo });
        }
      });

      socket.emit("meet_existing_peers", existingPeers);

      const participantPayload = {
        userId: user.userId,
        name: user.name,
        micOn: mediaState?.micOn ?? true,
        camOn: mediaState?.camOn ?? true,
        handRaised: false,
        isScreenSharing: false,
      };

      roomPeers.set(socket.id, participantPayload);

      // Notify existing peers that someone joined
      socket.to(normalizedRoom).emit("meet_peer_joined", {
        socketId: socket.id,
        ...participantPayload,
      });
    });

    // ==================== WEBRTC SIGNALING ====================
    socket.on("webrtc_offer", ({ targetSocketId, offer, caller }) => {
      io.to(targetSocketId).emit("webrtc_offer", {
        fromSocketId: socket.id,
        offer,
        caller,
      });
    });

    socket.on("webrtc_answer", ({ targetSocketId, answer }) => {
      io.to(targetSocketId).emit("webrtc_answer", {
        fromSocketId: socket.id,
        answer,
      });
    });

    socket.on("webrtc_ice_candidate", ({ targetSocketId, candidate }) => {
      io.to(targetSocketId).emit("webrtc_ice_candidate", {
        fromSocketId: socket.id,
        candidate,
      });
    });

    // ==================== MEDIA & PRESENCE STATE SYNC ====================
    socket.on("meet_media_state_change", ({ roomCode, updates }) => {
      const normalizedRoom = roomCode.trim().toLowerCase();
      const roomPeers = meetRooms.get(normalizedRoom);
      if (roomPeers && roomPeers.has(socket.id)) {
        const updated = { ...roomPeers.get(socket.id), ...updates };
        roomPeers.set(socket.id, updated);
        socket.to(normalizedRoom).emit("meet_peer_state_updated", {
          socketId: socket.id,
          updates,
        });
      }
    });

    // ==================== LIVE REACTIONS ====================
    socket.on("meet_reaction", ({ roomCode, emoji, senderName }) => {
      const normalizedRoom = roomCode.trim().toLowerCase();
      io.to(normalizedRoom).emit("meet_reaction", {
        id: `${Date.now()}-${Math.random()}`,
        emoji,
        senderName,
      });
    });

    // ==================== IN-MEETING CHAT (PERSISTED TO MONGODB) ====================
    socket.on("meet_chat_message", async ({ roomCode, senderId, senderName, text }) => {
      if (!text?.trim()) return;
      const normalizedRoom = roomCode.trim().toLowerCase();

      try {
        const saved = await MeetingMessage.create({
          roomCode: normalizedRoom,
          senderId,
          senderName,
          text: text.trim(),
        });

        io.to(normalizedRoom).emit("meet_chat_message", {
          _id: saved._id,
          senderId: saved.senderId,
          senderName: saved.senderName,
          text: saved.text,
          createdAt: saved.createdAt,
        });
      } catch (err) {
        console.error("Failed to persist meeting message:", err.message);
      }
    });

    // ==================== HOST END MEETING FOR ALL ====================
    socket.on("host_end_meeting", ({ roomCode }) => {
      const normalizedRoom = roomCode.trim().toLowerCase();
      io.to(normalizedRoom).emit("meeting_ended_by_host");
      meetRooms.delete(normalizedRoom);
    });

    const leaveAllMeetRooms = () => {
      meetRooms.forEach((peers, roomCode) => {
        if (peers.has(socket.id)) {
          const leftPeer = peers.get(socket.id);
          peers.delete(socket.id);
          socket.leave(roomCode);
          socket.to(roomCode).emit("meet_peer_left", {
            socketId: socket.id,
            name: leftPeer?.name,
          });
          if (peers.size === 0) {
            meetRooms.delete(roomCode);
          }
        }
      });
    };

    socket.on("leave_meet_room", leaveAllMeetRooms);

    socket.on("disconnect", async () => {
      leaveAllMeetRooms();

      if (userId && onlineUsers.has(userId)) {
        const userSockets = onlineUsers.get(userId);
        userSockets.delete(socket.id);
        if (userSockets.size === 0) {
          onlineUsers.delete(userId);
          try {
            await User.findByIdAndUpdate(userId, {
              isOnline: false,
              lastSeen: new Date(),
            });
          } catch (err) {
            console.error("Disconnect DB error:", err.message);
          }
        }
        io.emit("online_count", onlineUsers.size);
      }
    });
  });
};
