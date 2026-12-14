import { getMyExcuses, getAllExcuses, getExcuseDetail } from "./api";

function normalizeLetter(item) {
  if (!item) return null;
  return {
    ...item,
    section: item.course_section || item.section || "",
    date_from: item.absence_start_date || item.date_from || "",
    date_to: item.absence_end_date || item.date_to || "",
    reason: item.reason_details || item.reason || "",
    admin_remarks: item.remarks || item.admin_remarks || "",
  };
}

export async function getLetters(status = "") {
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const cleanStatus = status || "all";

  let res;
  if (user.id && user.role === "student") {
    res = await getMyExcuses(user.id, cleanStatus);
  } else {
    res = await getAllExcuses(cleanStatus);
  }

  return (res.data || []).map(normalizeLetter);
}

export async function getLetter(id) {
  const res = await getExcuseDetail(id);
  return normalizeLetter(res.data);
}