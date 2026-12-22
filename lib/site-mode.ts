/** Role fixtures are available only to explicitly enabled local test runs. */
export function localShowcaseEnabled(env: Record<string, string | undefined> = process.env) {
  return env.VERCEL !== '1' && env.HOMEFIT_LOCAL_CLASSIC_DEMO === '1'
}
