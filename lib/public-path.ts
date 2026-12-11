/** Empty in dev and on a Node server. `/HomeBuild-Estimator` on the GitHub Pages build. */
export function publicPath(path: string): string {
  const base = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${base}${suffix}`;
}
