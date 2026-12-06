const repository = "petermonky/min-hirono";
export const latestReleaseApi = `https://api.github.com/repos/${repository}/releases/latest`;

type Release = {
  tag_name?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: { name: string; state: string }[];
};

export function availableUpdate(installed: string, release: Release) {
  const stable = /^v?(\d+)\.(\d+)\.(\d+)$/;
  const current = stable.exec(installed);
  const tag = release.tag_name ?? "";
  const latest = stable.exec(tag);
  if (!current || !latest || release.draft || release.prerelease) return null;
  for (let i = 1; i <= 3; i++) {
    const difference = Number(latest[i]) - Number(current[i]);
    if (difference < 0) return null;
    if (difference > 0) {
      if (!release.assets?.some(asset => asset.name === "your-hirono.apk" && asset.state === "uploaded")) return null;
      return { version: tag.replace(/^v/, ""), url: `https://github.com/${repository}/releases/download/${tag}/your-hirono.apk` };
    }
  }
  return null;
}
