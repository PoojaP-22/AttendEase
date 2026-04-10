const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema(
  {
    student_id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    class: { type: Number, required: true, index: true },
    section: { type: String, required: true, index: true },
    roll_number: { type: Number },
    gender: { type: String },
    guardian_phone: { type: String },
  },
  {
    timestamps: true,
    collection: "students",
    strict: false,
  }
);

studentSchema.index({ class: 1, section: 1, roll_number: 1 });

module.exports = mongoose.model("Student", studentSchema);
