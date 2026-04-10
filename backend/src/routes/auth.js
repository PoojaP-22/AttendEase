const express = require("express");
const bcrypt = require("bcryptjs");

const Teacher = require("../models/Teacher");
const { issueToken } = require("../middleware/auth");

const router = express.Router();

router.post("/login", async (req, res, next) => {
  try {
    const { teacher_id, password } = req.body || {};

    if (!teacher_id || !password) {
      return res.status(400).json({ message: "teacher_id and password are required" });
    }

    const teacher = await Teacher.findOne({ teacher_id: String(teacher_id).trim() }).lean();
    if (!teacher || !teacher.password_hash) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const valid = await bcrypt.compare(String(password), teacher.password_hash);
    if (!valid) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = issueToken(teacher);

    return res.json({
      token,
      teacher: {
        teacher_id: teacher.teacher_id,
        name: teacher.name,
        assigned_subjects: teacher.assigned_subjects || "",
      },
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
