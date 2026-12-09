import { localizedHref } from "./navigation-links";

export const jobApplicationId = "apply";

export function jobApplicationHref(slug: string, amharic = false) {
  return localizedHref(`/careers/${slug}#${jobApplicationId}`, amharic);
}
