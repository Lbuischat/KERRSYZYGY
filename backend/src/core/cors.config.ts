// Browser origins are not authentication. JWT remains required for private routes.
// Local development uses Angular CLI; deployments specify exact HTTPS origins.
export function allowedOrigins(raw: string | undefined): string[] {
  const values =
    raw === undefined
      ? ["http://localhost:4200", "http://127.0.0.1:4200"]
      : raw
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean);
  return [
    ...new Set(
      values.map((value) => {
        const url = new URL(value);
        if (
          url.origin !== value ||
          url.username ||
          url.password ||
          (url.protocol !== "https:" &&
            !(
              url.protocol === "http:" &&
              ["localhost", "127.0.0.1"].includes(url.hostname)
            ))
        ) {
          throw new Error("Invalid CORS origin configuration.");
        }
        return url.origin;
      }),
    ),
  ];
}
