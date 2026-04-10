const express = require("express");

const { bulkUpsertAttendance, getAttendance } = require("../controllers/attendanceController");
const { verifyAuth } = require("../middleware/auth");

const router = express.Router();

router.use(verifyAuth);
router.post("/bulk", bulkUpsertAttendance);
router.get("/", getAttendance);

module.exports = router;
