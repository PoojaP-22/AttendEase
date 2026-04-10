import Dexie from "dexie";

export const localDB = new Dexie("AttendEaseOfflineDB");

localDB.version(1).stores({
  students: "student_id,class,section,name",
  attendanceQueue: "attendance_id,synced,date,class,section,student_id,status",
  cache: "key,updatedAt",
});

export async function saveStudentsToCache(students = []) {
  if (!students.length) return;
  await localDB.students.bulkPut(students);
}

export async function getCachedStudentsByClassSection(className, section, page = 1, limit = 100) {
  const offset = (page - 1) * limit;
  const allRecords = await localDB.students.toArray();
  const all = allRecords
    .filter(
      (student) =>
        String(student.class) === String(className) &&
        String(student.section) === String(section)
    )
    .sort((a, b) => (a.roll_number || 99999) - (b.roll_number || 99999));

  return {
    data: all.slice(offset, offset + limit),
    total: all.length,
  };
}

export async function queueAttendanceRecord(record) {
  await localDB.attendanceQueue.put({ ...record, synced: false });
}

export async function getUnsyncedAttendanceBatch(batchSize = 50) {
  return localDB.attendanceQueue.where("synced").equals(false).limit(batchSize).toArray();
}

export async function markAttendanceSynced(attendanceIds = []) {
  if (!attendanceIds.length) return;

  await localDB.transaction("rw", localDB.attendanceQueue, async () => {
    await Promise.all(
      attendanceIds.map(async (attendanceId) => {
        const record = await localDB.attendanceQueue.get(attendanceId);
        if (record) {
          await localDB.attendanceQueue.put({ ...record, synced: true, syncedAt: new Date().toISOString() });
        }
      })
    );
  });
}

export async function getLocalAttendanceByFilters({ className, section, date }) {
  let records = await localDB.attendanceQueue.toArray();

  if (date) records = records.filter((r) => r.date === date);
  if (className) records = records.filter((r) => String(r.class) === String(className));
  if (section) records = records.filter((r) => String(r.section) === String(section));

  return records;
}
