const Attendance = require("../models/Attendance");
const Student = require("../models/Student");

function buildDateMatch(from, to) {
  if (!from && !to) return {};
  const date = {};
  if (from) date.$gte = new Date(`${from}T00:00:00.000Z`);
  if (to) date.$lte = new Date(`${to}T23:59:59.999Z`);
  return { date };
}

async function classwiseReport(req, res, next) {
  try {
    const { from, to } = req.query;
    const dateMatch = buildDateMatch(from, to);

    const data = await Attendance.aggregate([
      { $match: dateMatch },
      {
        $lookup: {
          from: "students",
          localField: "student_id",
          foreignField: "student_id",
          as: "student",
        },
      },
      { $unwind: "$student" },
      {
        $group: {
          _id: { class: "$student.class", status: "$status" },
          count: { $sum: 1 },
        },
      },
      {
        $group: {
          _id: "$_id.class",
          statuses: { $push: { k: "$_id.status", v: "$count" } },
        },
      },
      {
        $project: {
          _id: 0,
          class: "$_id",
          summary: { $arrayToObject: "$statuses" },
        },
      },
      { $sort: { class: 1 } },
    ]);

    const normalized = data.map((item) => ({
      class: item.class,
      Present: item.summary.Present || 0,
      Absent: item.summary.Absent || 0,
      Late: item.summary.Late || 0,
      Excused: item.summary.Excused || 0,
    }));

    return res.json(normalized);
  } catch (error) {
    return next(error);
  }
}

async function monthlyReport(req, res, next) {
  try {
    const { class: className, section } = req.query;
    const studentQuery = {};
    if (className) studentQuery.class = Number(className);
    if (section) studentQuery.section = String(section);

    const students = await Student.find(studentQuery).select("student_id section").lean();
    const studentIds = students.map((s) => s.student_id);

    if (studentIds.length === 0) return res.json([]);

    const records = await Attendance.aggregate([
      {
        $match: {
          student_id: { $in: studentIds },
          date: { $gte: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30) },
        },
      },
      {
        $lookup: {
          from: "students",
          localField: "student_id",
          foreignField: "student_id",
          as: "student",
        },
      },
      { $unwind: "$student" },
      {
        $group: {
          _id: {
            day: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
            section: "$student.section",
          },
          total: { $sum: 1 },
          presentOrExcused: {
            $sum: {
              $cond: [{ $in: ["$status", ["Present", "Excused"]] }, 1, 0],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          date: "$_id.day",
          section: "$_id.section",
          percentage: {
            $round: [
              {
                $multiply: [{ $divide: ["$presentOrExcused", "$total"] }, 100],
              },
              2,
            ],
          },
        },
      },
      { $sort: { date: 1 } },
    ]);

    return res.json(records);
  } catch (error) {
    return next(error);
  }
}

async function studentReport(req, res, next) {
  try {
    const { student_id } = req.params;
    const student = await Student.findOne({ student_id }).lean();
    if (!student) return res.status(404).json({ message: "Student not found" });

    const records = await Attendance.find({ student_id }).sort({ date: 1 }).lean();

    const statusCounts = records.reduce(
      (acc, row) => {
        acc[row.status] = (acc[row.status] || 0) + 1;
        return acc;
      },
      { Present: 0, Absent: 0, Late: 0, Excused: 0 }
    );

    const absentDates = records
      .filter((row) => row.status === "Absent")
      .map((row) => new Date(row.date).toISOString().slice(0, 10));

    const daily = records.map((row) => ({
      date: new Date(row.date).toISOString().slice(0, 10),
      status: row.status,
      attendancePercent: row.status === "Present" || row.status === "Excused" ? 100 : 0,
    }));

    return res.json({
      student,
      statusCounts,
      absentDates,
      daily,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  classwiseReport,
  monthlyReport,
  studentReport,
};
