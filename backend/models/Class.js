const mongoose = require('mongoose');

const ClassSchema = new mongoose.Schema({
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  description: String,
  startTime: { type: Date, required: true },
  endTime: { type: Date, required: true },
  students: [{ type: String }],
  eventId: String,
  meetLink: String,
});

module.exports = mongoose.model('Class', ClassSchema);