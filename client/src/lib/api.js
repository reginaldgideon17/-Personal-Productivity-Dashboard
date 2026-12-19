const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')

export function getToken(){
return window.localStorage.getItem('my-hub.token')
}
export function setToken(token){
    window.localStorage.setItem('my-hub.token',token)
    
}
export function clearToken(){
    window.localStorage.removeItem('my-hub.token')

}
export async function api(path, options ={}){
    // A file upload sends FormData. The browser must set its own Content-Type for that.
    const isForm = options.body instanceof FormData
    const headers={}
    if(!isForm){
        headers['Content-Type'] = 'application/json'
    }
    if(path.startsWith('/guest/')){
        try {
            const pass = window.sessionStorage.getItem('my-hub.guest-pass')
            if(pass) headers['X-Guest-Pass'] = pass
        } catch { /* private mode: no passcode sent */ }
    }
    const token = getToken()
    if(token){
        headers.Authorization = 'Bearer ' + token
    }
    let body
    if(isForm){
        body = options.body
    } else if(options.body){
        body = JSON.stringify(options.body)
    }
    const res = await fetch(`${API_BASE_URL}/api${path}`,{
        method:options.method || 'GET',
        headers: headers,
        body: body,
    })
    if (res.status === 204) return null
    const data = await res.json()
    if(!res.ok){
        const error = new Error(data.error || 'Something went wrong')
        if(data.needs_passcode) error.needsPasscode = true
        throw error
    }
    return data
}