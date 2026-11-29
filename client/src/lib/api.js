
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
    const headers={
        'Content-Type': 'application/json'
    }
    const token = getToken()
    if(token){
        headers.Authorization = 'Bearer ' + token
    }
    const res = await fetch('/api'+path,{
        method:options.method || 'GET',
        headers: headers,
        body: options.body? JSON.stringify(options.body): undefined,
    })
    if (res.status === 204) return null
    const data = await res.json()
    if(!res.ok){
        throw new Error(data.error || 'Something went wrong')
    }
    return data
}       