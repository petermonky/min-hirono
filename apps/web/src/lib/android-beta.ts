export function androidBetaEligible(username: string, environment: string | undefined) {
  return environment === "production" && (username === "min" || username === "peter");
}
