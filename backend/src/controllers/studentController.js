const Student = require("../models/Student");

async function getStudents(req, res, next) {
  try {
    const {
      class: className,
      section,
      page = 1,
      limit = 100,
      search,
    } = req.query;

    const query = {};
    if (className) query.class = Number(className);
    if (section) query.section = section;
    if (search) query.name = { $regex: search, $options: "i" };

    const skip = (Math.max(1, Number(page)) - 1) * Math.max(1, Number(limit));

    const [students, total] = await Promise.all([
      Student.find(query)
        .sort({ roll_number: 1, name: 1 })
        .skip(skip)
        .limit(Math.min(200, Math.max(1, Number(limit))))
        .lean(),
      Student.countDocuments(query),
    ]);

    res.json({
      data: students,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit || 1)),
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getStudents,
};
