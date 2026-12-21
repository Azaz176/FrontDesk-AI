export type ToolName =
  | "get_business_info"
  | "check_availability"
  | "book_appointment"
  | "find_appointment"
  | "reschedule_appointment"
  | "cancel_appointment"
  | "take_message"
  | "transfer_to_human";

export const TOOL_LABELS: Record<ToolName, string> = {
  get_business_info: "Looked up business info",
  check_availability: "Checked the calendar",
  book_appointment: "Booked an appointment",
  find_appointment: "Found the appointment",
  reschedule_appointment: "Rescheduled",
  cancel_appointment: "Cancelled",
  take_message: "Left a message for the team",
  transfer_to_human: "Transferred to staff",
};
