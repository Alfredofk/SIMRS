import crypto from 'crypto'
import LZString from 'lz-string'

// Helper to get configuration dynamically
function getBpjsConfig() {
  return {
    consId: process.env.BPJS_CONS_ID || '',
    secretKey: process.env.BPJS_SECRET_KEY || '',
    userKeyVClaim: process.env.BPJS_USER_KEY_VCLAIM || '',
    userKeyAntrol: process.env.BPJS_USER_KEY_ANTROL || '',
    vclaimUrl: process.env.BPJS_API_URL || 'https://apijkn-dev.bpjs-kesehatan.go.id/vclaim-rest-dev',
    antrolUrl: process.env.BPJS_ANTROL_URL || 'https://apijkn-dev.bpjs-kesehatan.go.id/antreanrs_dev'
  }
}

export interface BpjsHeaders {
  'X-cons-id': string
  'X-timestamp': string
  'X-signature': string
  'user_key': string
  'Accept': string
  'Content-Type': string
}

/**
 * Generate signature and headers for BPJS Kesehatan API
 */
export function generateBpjsHeaders(serviceType: 'vclaim' | 'antrol', customTimestamp?: string): BpjsHeaders {
  const config = getBpjsConfig()
  const timestamp = customTimestamp || Math.floor(Date.now() / 1000).toString()
  const dataToSign = `${config.consId}&${timestamp}`
  const signature = crypto
    .createHmac('sha256', config.secretKey)
    .update(dataToSign)
    .digest('base64')

  const userKey = serviceType === 'vclaim' ? config.userKeyVClaim : config.userKeyAntrol

  return {
    'X-cons-id': config.consId,
    'X-timestamp': timestamp,
    'X-signature': signature,
    'user_key': userKey,
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  }
}

/**
 * Decrypt AES-256-CBC encrypted and LZ-String compressed BPJS response
 */
export function decryptBpjsResponse(encryptedData: string, timestamp: string): string {
  if (!encryptedData) return ''

  const config = getBpjsConfig()
  // Key string: ConsID + SecretKey + Timestamp
  const keyString = `${config.consId}${config.secretKey}${timestamp}`

  // Key is SHA-256 hash of keyString
  const keyHash = crypto.createHash('sha256').update(keyString).digest()

  // IV is the first 16 bytes of keyHash
  const iv = keyHash.subarray(0, 16)

  // Decrypt using AES-256-CBC
  const decipher = crypto.createDecipheriv('aes-256-cbc', keyHash, iv)
  decipher.setAutoPadding(true)

  let decrypted = decipher.update(encryptedData, 'base64', 'utf8')
  decrypted += decipher.final('utf8')

  // Decompress using LZString
  const decompressed = LZString.decompressFromEncodedURIComponent(decrypted)
  return decompressed || decrypted
}

/**
 * Core API wrapper to fetch and decrypt from BPJS VClaim or Antrean RS
 */
export async function fetchBpjs(
  serviceType: 'vclaim' | 'antrol',
  endpoint: string,
  options: RequestInit = {}
): Promise<{ metaData: { code: string; message: string }; response: any }> {
  const config = getBpjsConfig()
  const baseUrl = serviceType === 'vclaim' ? config.vclaimUrl : config.antrolUrl
  const url = `${baseUrl}${endpoint}`

  const timestamp = Math.floor(Date.now() / 1000).toString()
  const headers = generateBpjsHeaders(serviceType, timestamp)

  const fetchOptions: RequestInit = {
    ...options,
    headers: {
      ...headers,
      ...(options.headers || {}),
    } as any,
  }

  try {
    const res = await fetch(url, fetchOptions)
    
    // Check if response is JSON
    const contentType = res.headers.get('content-type')
    if (!contentType || !contentType.includes('application/json')) {
      const text = await res.text()
      return {
        metaData: { code: res.status.toString(), message: text || res.statusText },
        response: null
      }
    }

    const data = await res.json()
    const { metaData, response } = data

    let decryptedResponse = response
    if (response && typeof response === 'string') {
      try {
        const decryptedStr = decryptBpjsResponse(response, timestamp)
        decryptedResponse = JSON.parse(decryptedStr)
      } catch (e) {
        console.error('Failed to decrypt BPJS response:', e)
      }
    }

    return {
      metaData: metaData || { code: res.status.toString(), message: res.statusText },
      response: decryptedResponse,
    }
  } catch (error: any) {
    console.error(`BPJS API call failed: ${url}`, error)
    return {
      metaData: { code: '500', message: error.message || 'Internal Server Error' },
      response: null,
    }
  }
}
