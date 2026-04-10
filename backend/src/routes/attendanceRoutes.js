const express = require("express");
const {
  postBulkAttendance,
  getAttendance,
  getStudentAttendance,
  getAttendanceReport,
} = require("../controllers/attendanceController");

const router = express.Router();

router.post("/bulk", postBulkAttendance);
router.get("/", getAttendance);
router.get("/report", getAttendanceReport);
router.get("/student/:id", getStudentAttendance);

module.exports = router;
