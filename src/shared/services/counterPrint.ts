/** Fast path: submits the exact plain-text receipt to the local print agent via form POST.
 * Form navigation reaches loopback where modern browsers block fetch (Private Network Access). */
const BRIDGE_URL = 'http://127.0.0.1:17890'

export function printViaCounterAgent(text: string, idempotencyKey: string): Promise<boolean> {
  return new Promise((resolve) => {
    const frameName = `ia_print_frame_${Date.now()}`
    const iframe = document.createElement('iframe')
    iframe.name = frameName
    iframe.setAttribute('aria-hidden', 'true')
    iframe.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;border:0'
    const form = document.createElement('form')
    form.method = 'POST'
    form.action = `${BRIDGE_URL}/print`
    form.target = frameName
    for (const [name, value] of [['text', text], ['idempotencyKey', idempotencyKey]]) {
      const input = document.createElement('input')
      input.type = 'hidden'
      input.name = name
      input.value = value
      form.appendChild(input)
    }
    let settled = false
    const done = (ok: boolean) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      iframe.remove()
      form.remove()
      resolve(ok)
    }
    const timer = window.setTimeout(() => done(false), 4000)
    iframe.onload = () => done(true)
    iframe.onerror = () => done(false)
    document.body.appendChild(iframe)
    document.body.appendChild(form)
    form.submit()
  })
}
