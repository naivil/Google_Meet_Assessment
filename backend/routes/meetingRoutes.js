import express from "express";
import {
  createMeeting,
  getMeetingByCode,
  getMeetingHistory,
  endMeeting,
} from "../controllers/meetingController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/create", protect, createMeeting);
router.get("/history", protect, getMeetingHistory);
router.get("/:roomCode", protect, getMeetingByCode);
router.post("/:roomCode/end", protect, endMeeting);

export default router;
