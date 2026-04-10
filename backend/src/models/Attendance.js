const mongoose = require("mongoose");

const attendanceSchema = new mongoose.Schema(
  {
    attendance_id: { type: String, index: true, sparse: true },
    student_id: { type: String, required: true, index: true },
    date: { type: Date, required: true, index: true },
    status: {
      type: String,
      enum: ["Present", "Absent", "Late", "Excused"],
      required: true,
      index: true,
    },
    subject_id: { type: String, required: true, index: true },
    teacher_id: { type: String, required: true, index: true },
    attendance_timestamp: {
      type: Number,
      default: () => Math.floor(Date.now() / 1000),
      index: true,
    },
  },
  {
    timestamps: true,
    collection: "attendance",
    strict: false,
  }
);

attendanceSchema.index({ student_id: 1, date: 1 });
attendanceSchema.index({ date: 1, subject_id: 1, teacher_id: 1 });
attendanceSchema.index({ student_id: 1, subject_id: 1, date: 1 });
attendanceSchema.index({ student_id: 1, date: 1, subject_id: 1 }, { unique: true });

module.exports = mongoose.model("Attendance", attendanceSchema);
