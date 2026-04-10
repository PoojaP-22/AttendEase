import Dexie from "dexie";

export const db = new Dexie("VidhyalayaAttendanceDB");

db.version(1).stores({
  teachers: "teacher_id, name",
  students: "student_id, class, section, name, gender, village",
  attendance: "++id, student_id, date, status, subject_id, teacher_id, syncStatus, class, section, submitted",
  reports: "key, updatedAt",
});

export async function upsertStudents(students = []) {
  if (!students.length) return;
  await db.students.bulkPut(students);
}

export async function getStudentsByClassSection(className, section) {
  const all = await db.students.toArray();
  return all
    .filter((row) => String(row.class) === String(className) && String(row.section) === String(section))
    .sort((a, b) => (a.roll_number || 9999) - (b.roll_number || 9999));
}

export async function cacheReport(key, data) {
  await db.reports.put({ key, data, updatedAt: new Date().toISOString() });
}

export async function getCachedReport(key) {
  return db.reports.get(key);
}
