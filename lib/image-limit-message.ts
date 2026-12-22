export function imageLimitMessage(reason?: string | null) {
  if (reason === 'personal')
    return 'This browser has used today’s free images. Sign in for more free tries or try again tomorrow.'
  if (reason === 'network')
    return 'This network has reached today’s visitor limit. Sign in for free daily tries or try again tomorrow.'
  if (reason === 'guest_pool')
    return 'Today’s shared visitor images are used up. Sign in for free daily tries or try again tomorrow.'
  if (reason === 'site') return 'HomeFit has reached today’s image limit. Try again after 00:00 UTC.'
  return 'No free visitor image tries are available right now.'
}
