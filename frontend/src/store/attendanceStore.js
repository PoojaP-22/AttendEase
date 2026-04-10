import { create } from "zustand";

const defaultSelection = {
  className: "",
  section: "",
  date: new Date().toISOString().slice(0, 10),
  subject_id: "",
};

function loadSelection() {
  try {
    const saved = JSON.parse(localStorage.getItem("att_selection") || "null");
    if (!saved || typeof saved !== "object") return defaultSelection;
    return {
      ...defaultSelection,
      ...saved,
      date: saved.date || defaultSelection.date,
    };
  } catch {
    return defaultSelection;
  }
}

const useAttendanceStore = create((set) => ({
  teacher: JSON.parse(localStorage.getItem("att_teacher") || "null"),
  token: localStorage.getItem("att_jwt") || "",
  selection: loadSelection(),
  marks: {},
  syncState: "synced",
  toast: null,

  setAuth: ({ teacher, token }) =>
    set(() => {
      localStorage.setItem("att_teacher", JSON.stringify(teacher));
      if (token && !String(token).startsWith("offline-")) {
        localStorage.setItem("att_jwt", token);
      } else {
        localStorage.removeItem("att_jwt");
      }
      return { teacher, token };
    }),

  logout: () =>
    set(() => {
      localStorage.removeItem("att_teacher");
      localStorage.removeItem("att_jwt");
      localStorage.removeItem("att_selection");
      return { teacher: null, token: "", marks: {}, selection: defaultSelection };
    }),

  setSelection: (patch) =>
    set((state) => {
      const selection = {
        ...state.selection,
        ...patch,
      };
      localStorage.setItem("att_selection", JSON.stringify(selection));
      return { selection };
    }),

  setMark: (studentId, status) =>
    set((state) => ({
      marks: {
        ...state.marks,
        [studentId]: status,
      },
    })),

  replaceMarks: (marks) =>
    set(() => ({
      marks: { ...(marks || {}) },
    })),

  markAllPresent: (studentIds) =>
    set((state) => {
      const next = { ...state.marks };
      studentIds.forEach((id) => {
        next[id] = "Present";
      });
      return { marks: next };
    }),

  clearMarks: () => set(() => ({ marks: {} })),

  setSyncState: (syncState) => set(() => ({ syncState })),

  notify: (toast) => set(() => ({ toast })),
  clearToast: () => set(() => ({ toast: null })),
}));

export default useAttendanceStore;
