/**
 * Personal data FoxPassport stores beyond the account, sign-in, location and
 * payment details that each privacy text describes in its own words. The
 * privacy page and the sign-up text both show this list, so they can't
 * disagree. Each entry follows the API schema: when the API starts or stops
 * storing something, change it here.
 */
export const PERSONAL_DATA_COLLECTED = [
  {
    label: "Address & Social Links",
    text: "The address, city, province, country and social media links you add to your profile.",
  },
  {
    label: "Identity Documents",
    text: "When you verify your identity or apply for a role, we collect a government ID and a selfie. Depending on the role, we also collect an NBI or background clearance.",
  },
  {
    label: "Role Applications",
    text: "Your business name, contact number, address or base location, tax identification number (TIN), TIN ID, BIR or business permit, experience, portfolio and CV, depending on the role.",
  },
  {
    label: "Partnerships & Investments",
    text: "Your company name, planned investment range and proof of funds when you apply as an investor, and the terms of the partnerships and investments you make.",
  },
  {
    label: "Messages & Posts",
    text: "The messages, voice messages, photos and files you send, and your posts, comments and reviews.",
  },
  {
    label: "Guest Details",
    text: "The name of each guest you add to a booking, and their email address and phone number if you give them.",
  },
  {
    label: "Signed Agreements",
    text: "If you sign an agreement with us, your name, the date and time, your IP address and your browser or device type.",
  },
  {
    label: "Device & Activity",
    text: "Your IP address and browser or device type when you sign in, and when you were last active. Google Fonts and Unsplash, which deliver our fonts and some photos, also receive your IP address.",
  },
] as const;
