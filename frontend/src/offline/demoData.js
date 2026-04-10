import { localDB, queueAttendanceRecord, saveStudentsToCache } from "./db";

function generateStudents() {
  const classes = ["6", "7", "8", "9", "10"];
  const sections = ["A", "B", "C"];
  const output = [];
  let serial = 1;

  classes.forEach((className) => {
    sections.forEach((section) => {
      for (let i = 1; i <= 40; i += 1) {
        output.push({
          student_id: `STD${serial.toString().padStart(4, "0")}`,
          name: `Student ${serial}`,
          class: className,
          section,
          roll_number: i,
        });
        serial += 1;
      }
    });
  });

  return output;
}

const demoTeachers = [
  { teacher_id: "T001", name: "R. Kumar" },
  { teacher_id: "T002", name: "S. Nair" },
  { teacher_id: "T003", name: "A. Begum" },
];

const demoSubjects = [
  { subject_id: "SUB001", name: "Mathematics", class: "10", teacher_id: "T001" },
  { subject_id: "SUB002", name: "Science", class: "10", teacher_id: "T002" },
  { subject_id: "SUB003", name: "English", class: "10", teacher_id: "T003" },
];

export async function ensureDemoData() {
  const marker = await localDB.cache.get("demo_initialized");
  if (marker?.value) return;

  const students = generateStudents();
  await saveStudentsToCache(students);

  await localDB.cache.put({
    key: "teachers_cache",
    value: demoTeachers,
    updatedAt: new Date().toISOString(),
  });

  await localDB.cache.put({
    key: "subjects_cache",
    value: demoSubjects,
    updatedAt: new Date().toISOString(),
  });

  const date = new Date().toISOString().slice(0, 10);
  await queueAttendanceRecord({
    attendance_id: `${date}_STD0001_SUB001`,
    student_id: "STD0001",
    date,
    status: "Present",
    subject_id: "SUB001",
    teacher_id: "T001",
    attendance_timestamp: new Date().toISOString(),
    class: "10",
    section: "A",
  });

  await localDB.cache.put({
    key: "demo_initialized",
    value: true,
    updatedAt: new Date().toISOString(),
  });
}
