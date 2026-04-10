const Attendance = require("../models/Attendance");

function dayRange(dateInput) {
  const start = new Date(`${dateInput}T00:00:00.000Z`);
  const end = new Date(`${dateInput}T23:59:59.999Z`);
  return { start, end };
}

async function bulkUpsertAttendance(req, res, next) {
  try {
    const rows = Array.isArray(req.body) ? req.body : req.body?.records;
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ message: "records array is required" });
    }

    const limitedRows = rows.slice(0, 1000);
    const operations = limitedRows.map((row) => {
      const { start, end } = dayRange(row.date);
      return {
        updateOne: {
          filter: {
            student_id: row.student_id,
            subject_id: row.subject_id,
            date: { $gte: start, $lte: end },
          },
          update: {
            $set: {
              student_id: row.student_id,
              subject_id: row.subject_id,
              teacher_id: row.teacher_id,
              date: start,
              status: row.status,
              attendance_timestamp: row.attendance_timestamp || Math.floor(Date.now() / 1000),
              attendance_id: row.attendance_id,
            },
          },
          upsert: true,
        },
      };
    });

    const result = await Attendance.bulkWrite(operations, { ordered: false });

    const inserted = result.upsertedCount || 0;
    const matched = result.matchedCount || 0;
    const modified = result.modifiedCount || 0;

    return res.json({
      inserted,
      updated: Math.max(matched, modified),
      failed: 0,
    });
  } catch (error) {
    return next(error);
  }
}

async function getAttendance(req, res, next) {
  try {
    const { student_id, from, to } = req.query;
    const query = {};

    if (student_id) query.student_id = String(student_id);
    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = new Date(`${from}T00:00:00.000Z`);
      if (to) query.date.$lte = new Date(`${to}T23:59:59.999Z`);
    }

    const records = await Attendance.find(query).sort({ date: -1 }).lean();
    return res.json(records);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  bulkUpsertAttendance,
  getAttendance,
};
