const mongoose = require("mongoose");

const teacherSchema = new mongoose.Schema(
  {
    teacher_id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    password_hash: { type: String },
    phone: { type: String },
    email: { type: String },
    assigned_subjects: { type: String },
    assigned_classes: [{ type: Number }],
  },
  {
    timestamps: true,
    collection: "teachers",
    strict: false,
  }
);

module.exports = mongoose.model("Teacher", teacherSchema);
