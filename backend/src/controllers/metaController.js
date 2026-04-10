const Teacher = require("../models/Teacher");
const Subject = require("../models/Subject");

async function getTeachers(req, res, next) {
  try {
    const teachers = await Teacher.find({}).sort({ name: 1 }).lean();
    res.json({ data: teachers });
  } catch (err) {
    next(err);
  }
}

async function getSubjects(req, res, next) {
  try {
    const { class: className } = req.query;
    const query = {};
    if (className) query.class = Number(className);

    const subjects = await Subject.find(query).sort({ subject_name: 1 }).lean();
    res.json({
      data: subjects.map((subject) => ({
        ...subject,
        name: subject.subject_name || subject.name,
      })),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getTeachers,
  getSubjects,
};
