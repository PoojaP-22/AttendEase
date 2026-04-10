export function resolveAttendanceConflict(localRecord, remoteRecord) {
  if (!remoteRecord) return localRecord;
  if (!localRecord) return remoteRecord;

  const localTime = Number(localRecord.attendance_timestamp || 0);
  const remoteTime = Number(remoteRecord.attendance_timestamp || 0);

  return localTime >= remoteTime ? localRecord : remoteRecord;
}
