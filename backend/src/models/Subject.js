const mongoose = require("mongoose");

const subjectSchema = new mongoose.Schema(
  {
    subject_id: { type: String, required: true, unique: true, index: true },
    subject_name: { type: String, required: true, trim: true },
    code: { type: String },
    class: { type: Number, index: true },
    teacher_id: { type: String, index: true },
  },
  {
    timestamps: true,
    collection: "subjects",
    strict: false,
  }
);

module.exports = mongoose.model("Subject", subjectSchema);
