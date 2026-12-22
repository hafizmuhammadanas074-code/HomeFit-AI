import { boundedJson } from '@/lib/request-body'
import { cookies } from 'next/headers'
import { z } from 'zod'
import { checkRequest, demoSignIn, failure, hosted, session, supabase, throttle } from '@/lib/server'
import { label, Problem, uuid } from '@/lib/types'
export async function POST(req: Request) {
  try {
    checkRequest(req)
    const form = await boundedJson(req),
      jar = await cookies()
    if (form.type === 'logout') {
      jar.delete('hf_actor')
      if (hosted) {
        const c = await supabase()
        await c.auth.signOut({ scope: 'local' })
      }
      return Response.json({ ok: true })
    }
    throttle('auth-' + (req.headers.get('x-real-ip') || 'local'), 35)
    if (form.type === 'demo') return Response.json({ role: await demoSignIn(uuid.parse(form.actor)) })
    const client = await supabase()
    const login = {
      email: z.email().max(250).parse(form.email),
      password: z.string().min(8).max(128).parse(form.password),
    }
    const result =
      form.type === 'signup'
        ? await client.auth.signUp({
            ...login,
            options: {
              data: {
                name: label.parse(form.name),
                application: form.application === 'worker' ? 'worker' : 'customer',
              },
            },
          })
        : await client.auth.signInWithPassword(login)
    if (result.error)
      throw new Problem(
        form.type === 'signup'
          ? 'Could not sign up. Check the email, password and signup rate limit.'
          : 'Check your email, password and confirmation status.',
        401
      )
    if (!result.data.session)
      return Response.json({
        notice: 'Check your email to confirm your account, then return here to sign in.',
      })
    jar.delete('hf_actor')
    return Response.json({ role: (await session()).me.role })
  } catch (e) {
    return failure(e)
  }
}
