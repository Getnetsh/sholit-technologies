export const sholitContact = {
  email: process.env.SHOLIT_CONTACT_EMAIL?.trim() || "info@sholit.com",
  phone: process.env.SHOLIT_CONTACT_PHONE?.trim() || "",
  hours: process.env.SHOLIT_CONTACT_HOURS?.trim() || "",
  usHeadquarters: process.env.SHOLIT_US_HQ_LOCATION?.trim() || "United States",
  europeHeadquarters: process.env.SHOLIT_EU_HQ_LOCATION?.trim() || "Europe",
};
