import { defineEventHandler, proxyRequest, readRawBody, getHeaders, getMethod, getQuery } from 'h3'

export default defineEventHandler(async (event) => {
  const method = getMethod(event)
  const headers = getHeaders(event)
  
  // Read raw body for non-GET/HEAD requests
  let body: any = undefined
  if (method !== 'GET' && method !== 'HEAD') {
    try {
      body = await readRawBody(event, false) // false means do not parse, return raw buffer/string
    } catch (e) {
      console.error("Error reading raw body in proxy:", e)
    }
  }
  
  // Get the subpath after /api/s3/
  const subpath = event.context.params?._ || ''
  
  // Reconstruct query parameters
  const query = getQuery(event)
  const queryString = Object.keys(query).length > 0 
    ? '?' + new URLSearchParams(query as any).toString() 
    : ''
    
  const remoteUrl = `https://api.u-u.my.id/api/s3/${subpath}${queryString}`
  const localUrl = `http://127.0.0.1:9000/${subpath}${queryString}`
  
  try {
    // Attempt remote proxy first
    return await proxyRequest(event, remoteUrl, {
      fetchOptions: {
        method,
        headers,
        body,
        timeout: 5000 // 5 seconds timeout for remote check
      }
    })
  } catch (err: any) {
    console.warn(`Remote proxy to ${remoteUrl} failed. Falling back to local backend: ${localUrl}. Error:`, err.message || err)
    
    // Fallback to local server
    return await proxyRequest(event, localUrl, {
      fetchOptions: {
        method,
        headers,
        body
      }
    })
  }
})
