const express = require("express");

const { classwiseReport, monthlyReport, studentReport } = require("../controllers/reportController");
const { verifyAuth } = require("../middleware/auth");

const router = express.Router();

router.use(verifyAuth);
router.get("/classwise", classwiseReport);
router.get("/monthly", monthlyReport);
router.get("/student/:student_id", studentReport);

module.exports = router;
