const express = require("express");

const Student = require("../models/Student");
const Subject = require("../models/Subject");
const { verifyAuth } = require("../middleware/auth");

const router = express.Router();

router.use(verifyAuth);

router.get("/subjects", async (req, res, next) => {
  try {
    const { class: className } = req.query;
    const query = {};
    if (className !== undefined) query.class = Number(className);

    const subjects = await Subject.find(query)
      .select("subject_id subject_name class")
      .sort({ subject_name: 1 })
      .lean();

    return res.json(subjects);
  } catch (error) {
    return next(error);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const { class: className, section } = req.query;
    const query = {};

    if (className !== undefined) query.class = Number(className);
    if (section) query.section = String(section).trim();

    const students = await Student.find(query)
      .sort({ class: 1, section: 1, roll_number: 1, name: 1 })
      .lean();

    return res.json(students);
  } catch (error) {
    return next(error);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const student = await Student.findOne({ student_id: req.params.id }).lean();
    if (!student) {
      return res.status(404).json({ message: "Student not found" });
    }
    return res.json(student);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
