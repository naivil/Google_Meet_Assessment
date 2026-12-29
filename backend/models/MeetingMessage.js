import mongoose from "mongoose";

const meetingMessageSchema = new mongoose.Schema(
  {
    roomCode: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    senderName: {
      type: String,
      required: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model("MeetingMessage", meetingMessageSchema);
