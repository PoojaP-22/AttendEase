import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("att_jwt");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use((response) => {
  const refreshed = response.headers["x-refresh-token"];
  if (refreshed) {
    localStorage.setItem("att_jwt", refreshed);
  }
  return response;
});

export async function loginTeacher(payload) {
  const response = await api.post("/auth/login", payload);
  return response.data;
}

export async function fetchStudents(params) {
  const response = await api.get("/students", { params });
  return response.data;
}

export async function fetchSubjects(params) {
  const response = await api.get("/students/subjects", { params });
  return response.data;
}

export async function fetchStudentById(studentId) {
  const response = await api.get(`/students/${studentId}`);
  return response.data;
}

export async function postBulkAttendance(records) {
  const response = await api.post("/attendance/bulk", { records });
  return response.data;
}

export async function fetchAttendance(params) {
  const response = await api.get("/attendance", { params });
  return response.data;
}

export async function fetchClasswiseReport(params) {
  const response = await api.get("/reports/classwise", { params });
  return response.data;
}

export async function fetchMonthlyReport(params) {
  const response = await api.get("/reports/monthly", { params });
  return response.data;
}

export async function fetchStudentReport(studentId) {
  const response = await api.get(`/reports/student/${studentId}`);
  return response.data;
}

export default api;
