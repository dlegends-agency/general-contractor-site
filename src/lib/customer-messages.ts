// Wording shared by the dashboard (what the contractor sees and edits) and the server that sends. See supabase/update-2026-12-08-reviews.sql.

export const DEFAULT_REVIEW = {
  email_subject: "How did we do, {{first_name}}?",
  email_body:
    "Hi {{first_name}},\n\nThank you for choosing {{business_name}}. Would you take a minute to leave us a Google review? Honest feedback helps us, and helps your neighbors choose.\n\n{{review_link}}\n\nThank you,\n{{business_name}}",
  sms_body: "Hi {{first_name}}, thanks for choosing {{business_name}}! Would you leave us a Google review? {{review_link}}",
};

export const CAMPAIGN_IDEAS = [
  { name: "Seasonal check-up", subject: "Time for a check-up, {{first_name}}?", body: "Hi {{first_name}},\n\nIt has been a while since we worked together. Is there anything around the property you would like us to look at this season? Just reply to this email.\n\n{{business_name}}" },
  { name: "Thank you", subject: "Thank you from {{business_name}}", body: "Hi {{first_name}},\n\nJust a note to say thank you for your business. If you or a neighbor need help with a project, we would love to hear from you.\n\n{{business_name}}" },
];

export const PLACEHOLDERS = "{{first_name}}, {{business_name}}, {{job}}, {{review_link}}";
export const SMS_MAX = 320;

export interface MessageFields {
  first_name: string;
  business_name: string;
  job: string;
  review_link: string;
}

export const firstName = (name: string | null | undefined) => (name ?? "").trim().split(/\s+/)[0] || "there";

export const fillTemplate = (template: string, f: MessageFields) =>
  template.replace(/\{\{\s*(first_name|business_name|job|review_link)\s*\}\}/g, (_, key: keyof MessageFields) => f[key]);
