import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import API from "../services/api";

export const createMeetingThunk = createAsyncThunk(
  "meeting/create",
  async (title, { rejectWithValue }) => {
    try {
      const { data } = await API.post("/meetings/create", { title });
      return data.meeting;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || "Failed to create meeting");
    }
  }
);

export const fetchMeetingHistoryThunk = createAsyncThunk(
  "meeting/history",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await API.get("/meetings/history");
      return data;
    } catch (err) {
      return rejectWithValue("Failed to load meeting history");
    }
  }
);

export const fetchMeetingDetailsThunk = createAsyncThunk(
  "meeting/details",
  async (roomCode, { rejectWithValue }) => {
    try {
      const { data } = await API.get(`/meetings/${roomCode}`);
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || "Failed to load meeting room");
    }
  }
);

const meetingSlice = createSlice({
  name: "meeting",
  initialState: {
    history: [],
    currentMeeting: null,
    chatMessages: [],
    lobbyPrefs: {
      micOn: true,
      camOn: true,
    },
    loading: false,
    error: null,
  },
  reducers: {
    setLobbyPrefs: (state, action) => {
      state.lobbyPrefs = { ...state.lobbyPrefs, ...action.payload };
    },
    addMeetingChatMessage: (state, action) => {
      const msg = action.payload;
      const exists = state.chatMessages.some((m) => m._id && m._id === msg._id);
      if (!exists) {
        state.chatMessages.push(msg);
      }
    },
    clearCurrentMeeting: (state) => {
      state.currentMeeting = null;
      state.chatMessages = [];
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(createMeetingThunk.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(createMeetingThunk.fulfilled, (s, a) => {
        s.loading = false;
        s.currentMeeting = a.payload;
        s.history = [a.payload, ...s.history.filter((m) => m._id !== a.payload._id)];
      })
      .addCase(createMeetingThunk.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      })
      .addCase(fetchMeetingHistoryThunk.fulfilled, (s, a) => {
        s.history = a.payload;
      })
      .addCase(fetchMeetingDetailsThunk.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchMeetingDetailsThunk.fulfilled, (s, a) => {
        s.loading = false;
        s.currentMeeting = a.payload.meeting;
        s.chatMessages = a.payload.messages || [];
      })
      .addCase(fetchMeetingDetailsThunk.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });
  },
});

export const { setLobbyPrefs, addMeetingChatMessage, clearCurrentMeeting } =
  meetingSlice.actions;

export default meetingSlice.reducer;
