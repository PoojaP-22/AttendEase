const express = require("express");
const { getTeachers, getSubjects } = require("../controllers/metaController");

const router = express.Router();

router.get("/teachers", getTeachers);
router.get("/subjects", getSubjects);

module.exports = router;
