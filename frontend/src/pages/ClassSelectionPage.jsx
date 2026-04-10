import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchSubjects, fetchTeachers } from "../services/api";
import { localDB } from "../offline/db";

const classes = ["6", "7", "8", "9", "10"];
const sections = ["A", "B", "C"];

export default function ClassSelectionPage() {
  const navigate = useNavigate();
  const [className, setClassName] = useState("10");
  const [section, setSection] = useState("A");
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [subjectId, setSubjectId] = useState("");
  const [teacherId, setTeacherId] = useState("");

  useEffect(() => {
    const loadMeta = async () => {
      try {
        const [subjectsRes, teachersRes] = await Promise.all([
          fetchSubjects(className),
          fetchTeachers(),
        ]);

        setSubjects(subjectsRes.data || []);
        setTeachers(teachersRes.data || []);

        await localDB.cache.put({ key: "subjects_cache", value: subjectsRes.data || [], updatedAt: new Date().toISOString() });
        await localDB.cache.put({ key: "teachers_cache", value: teachersRes.data || [], updatedAt: new Date().toISOString() });
      } catch {
        const cachedSubjects = await localDB.cache.get("subjects_cache");
        const cachedTeachers = await localDB.cache.get("teachers_cache");

        setSubjects(cachedSubjects?.value || []);
        setTeachers(cachedTeachers?.value || []);
      }
    };

    loadMeta();
  }, [className]);

  const startMarking = () => {
    const params = new URLSearchParams({
      class: className,
      section,
      subject: subjectId,
      teacher: teacherId,
    });
    navigate(`/attendance?${params.toString()}`);
  };

  return (
    <section className="page-grid">
      <div className="glass-card page-card">
        <h2>Select Class Setup</h2>
        <div className="input-grid">
          <select value={className} onChange={(event) => setClassName(event.target.value)}>
            {classes.map((item) => <option key={item} value={item}>Class {item}</option>)}
          </select>

          <select value={section} onChange={(event) => setSection(event.target.value)}>
            {sections.map((item) => <option key={item} value={item}>Section {item}</option>)}
          </select>

          <select value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
            <option value="">Select Subject</option>
            {subjects
              .filter((subject) => !subject.class || String(subject.class) === String(className))
              .map((subject) => (
                <option key={subject.subject_id} value={subject.subject_id}>{subject.name}</option>
              ))}
          </select>

          <select value={teacherId} onChange={(event) => setTeacherId(event.target.value)}>
            <option value="">Select Teacher</option>
            {teachers.map((teacher) => (
              <option key={teacher.teacher_id} value={teacher.teacher_id}>{teacher.name}</option>
            ))}
          </select>
        </div>

        <button className="hero-btn" onClick={startMarking} type="button">Start Attendance</button>
      </div>
    </section>
  );
}
