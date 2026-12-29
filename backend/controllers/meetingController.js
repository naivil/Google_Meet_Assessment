import Meeting from "../models/Meeting.js";
import MeetingMessage from "../models/MeetingMessage.js";

// Generates Google Meet style code: abc-defg-hij
const generateRoomCode = () => {
  const chars = "abcdefghijklmnopqrstuvwxyz";
  const part = (len) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  return `${part(3)}-${part(4)}-${part(3)}`;
};

export const createMeeting = async (req, res) => {
  try {
    const { title } = req.body;
    let roomCode = generateRoomCode();

    // Guarantee uniqueness
    while (await Meeting.findOne({ roomCode })) {
      roomCode = generateRoomCode();
    }

    const meeting = await Meeting.create({
      roomCode,
      title: title?.trim() || "Instant Meeting",
      host: req.user._id,
      participants: [req.user._id],
      isActive: true,
    });

    const populated = await Meeting.findById(meeting._id).populate("host", "name email");

    res.status(201).json({
      message: "Meeting room created",
      meeting: populated,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to create meeting", error: error.message });
  }
};

export const getMeetingByCode = async (req, res) => {
  try {
    const roomCode = req.params.roomCode.trim().toLowerCase();
    let meeting = await Meeting.findOne({ roomCode }).populate("host", "name email");

    // Allow joining ad-hoc room codes gracefully by creating the room record
    if (!meeting) {
      meeting = await Meeting.create({
        roomCode,
        title: `Meeting (${roomCode})`,
        host: req.user._id,
        participants: [req.user._id],
        isActive: true,
      });
      meeting = await Meeting.findById(meeting._id).populate("host", "name email");
    } else {
      // Record user as a participant if not already listed
      if (!meeting.participants.some((id) => id.toString() === req.user._id.toString())) {
        meeting.participants.push(req.user._id);
      }
      if (!meeting.isActive) {
        meeting.isActive = true;
        meeting.endedAt = null;
      }
      await meeting.save();
    }

    const messages = await MeetingMessage.find({ roomCode })
      .sort({ createdAt: 1 })
      .limit(200)
      .lean();

    res.status(200).json({ meeting, messages });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch meeting details", error: error.message });
  }
};

export const getMeetingHistory = async (req, res) => {
  try {
    const userId = req.user._id;
    const meetings = await Meeting.find({
      $or: [{ host: userId }, { participants: userId }],
    })
      .populate("host", "name email")
      .sort({ updatedAt: -1 })
      .limit(20)
      .lean();

    res.status(200).json(meetings);
  } catch (error) {
    res.status(500).json({ message: "Failed to load meeting history", error: error.message });
  }
};

export const endMeeting = async (req, res) => {
  try {
    const roomCode = req.params.roomCode.trim().toLowerCase();
    const meeting = await Meeting.findOne({ roomCode });

    if (!meeting) {
      return res.status(404).json({ message: "Meeting not found" });
    }

    if (meeting.host.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Only the host can end the meeting for everyone" });
    }

    meeting.isActive = false;
    meeting.endedAt = new Date();
    await meeting.save();

    res.status(200).json({ message: "Meeting ended" });
  } catch (error) {
    res.status(500).json({ message: "Failed to end meeting", error: error.message });
  }
};
