export const helpAreas = [
  'home',
  'images',
  'photos',
  'workspace',
  'compare',
  'estimate',
  'general',
] as const
export type HelpArea = (typeof helpAreas)[number]

export function helpAreaForPath(path: string): HelpArea {
  if (path === '/') return 'home'
  if (path === '/image-generation') return 'images'
  if (path === '/photo-studio') return 'photos'
  if (path === '/workspace' || path.startsWith('/desk/')) return 'workspace'
  if (path === '/compare-plans') return 'compare'
  if (path === '/renovation') return 'estimate'
  return 'general'
}

export const helpAreaNames: Record<HelpArea, string> = {
  home: 'HomeFit homepage',
  images: 'Image Generation',
  photos: 'Photo Studio',
  workspace: 'Project Workspace',
  compare: 'Compare Plans',
  estimate: 'Renovation Estimator',
  general: 'a HomeFit page with no more information available',
}
