import { staffStatusLabel, staffStatusTone } from "../utils/staff";

export default function StaffStatus({ status }) {
  return <span className={`badge badge--${staffStatusTone(status)}`}>{staffStatusLabel(status)}</span>;
}
