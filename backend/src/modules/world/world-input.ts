import { BadRequestException } from "@nestjs/common";
// The existing map tracks welcome banners only for village/farm. Never use these
// client-reported discoveries to grant rewards, unlock commerce or prove movement.
export const VISUAL_REGIONS = ["village", "farm"] as const;
export function parseDiscoveries(body: unknown): string[] {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length !== 1 ||
    !Object.prototype.hasOwnProperty.call(body, "regions")
  )
    throw new BadRequestException("Invalid discovery data.");
  const regions = (body as { regions: unknown }).regions;
  if (
    !Array.isArray(regions) ||
    regions.length > 2 ||
    !regions.every((r) => VISUAL_REGIONS.includes(r)) ||
    new Set(regions).size !== regions.length
  )
    throw new BadRequestException("Invalid regions.");
  return [...regions];
}
