const { google } = require('googleapis');

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);

// Class Schedule and Google Meet Link generation logic
const createGoogleClassEvent = async (tokens, classData) => {
  oauth2Client.setCredentials(tokens);
  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

  const event = {
    summary: classData.title,
    start: { dateTime: classData.startTime, timeZone: 'Asia/Kolkata' },
    end: { dateTime: classData.endTime, timeZone: 'Asia/Kolkata' },
    attendees: classData.studentEmails.map(email => ({ email })),
    conferenceData: {
      createRequest: {
        requestId: `meet-${Date.now()}`,
        conferenceSolutionKey: { type: 'hangoutsMeet' }
      }
    }
  };

  const response = await calendar.events.insert({
    calendarId: 'primary',
    resource: event,
    conferenceDataVersion: 1,
  });

  return response.data;
};

module.exports = { oauth2Client, createGoogleClassEvent };