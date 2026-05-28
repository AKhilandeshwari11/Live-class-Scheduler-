const { google } = require("googleapis");
const oauth2Client = require("../config/google");
const Class = require("../models/Class");
const User = require("../models/User");

exports.createClass = async (req, res) => {
  try {
    const { title, description, startTime, endTime, students } = req.body;
    const teacherId = req.userId;

    const teacher = await User.findById(teacherId);
    if (!teacher) return res.status(404).json({ message: "Teacher not found" });

    oauth2Client.setCredentials({
      access_token: teacher.accessToken,
      refresh_token: teacher.refreshToken,
    });

    const calendar = google.calendar({ version: "v3", auth: oauth2Client });

    const event = {
      summary: title,
      description,
      start: { dateTime: startTime, timeZone: "Asia/Kolkata" },
      end: { dateTime: endTime, timeZone: "Asia/Kolkata" },
      attendees: students.map((email) => ({ email })),
      conferenceData: {
        createRequest: {
          requestId: Date.now().toString(),
          conferenceSolutionKey: { type: "hangoutsMeet" },
        },
      },
    };

    const response = await calendar.events.insert({
      calendarId: "primary",
      resource: event,
      conferenceDataVersion: 1,
      sendUpdates: "all",
    });

    const newClass = await Class.create({
      teacher: teacherId,
      title,
      description,
      startTime,
      endTime,
      students,
      meetLink: response.data.hangoutLink,
      eventId: response.data.id,
    });

    res.status(201).json(newClass);
  } catch (error) {
    console.error("createClass error:", error.message);
    res.status(500).json({ message: error.message || "Class creation failed" });
  }
};

exports.getClasses = async (req, res) => {
  try {
    const classes = await Class.find({ teacher: req.userId }).populate("teacher");
    res.json(classes);
  } catch (error) {
    res.status(500).json({ message: "Error fetching classes" });
  }
};

exports.cancelClass = async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id).populate("teacher");
    if (!classData) return res.status(404).json({ message: "Class not found" });

    oauth2Client.setCredentials({
      access_token: classData.teacher.accessToken,
      refresh_token: classData.teacher.refreshToken,
    });

    const calendar = google.calendar({ version: "v3", auth: oauth2Client });

    await calendar.events.delete({
      calendarId: "primary",
      eventId: classData.eventId,
      sendUpdates: "all",
    });

    await Class.findByIdAndDelete(req.params.id);
    res.json({ message: "Class cancelled" });
  } catch (error) {
    console.error("cancelClass error:", error.message);
    res.status(500).json({ message: "Cancellation failed" });
  }
};
