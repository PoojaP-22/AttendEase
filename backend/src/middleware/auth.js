const jwt = require("jsonwebtoken");

const TOKEN_TTL = "8h";

function issueToken(teacher) {
  return jwt.sign(
    {
      teacher_id: teacher.teacher_id,
      name: teacher.name,
    },
    process.env.JWT_SECRET,
    { expiresIn: TOKEN_TTL }
  );
}

function verifyAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");

    if (scheme !== "Bearer" || !token) {
      return res.status(401).json({ message: "Authorization token missing" });
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload;

    // Silent token refresh on each valid call.
    res.setHeader("x-refresh-token", issueToken(payload));

    return next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

module.exports = {
  verifyAuth,
  issueToken,
};
