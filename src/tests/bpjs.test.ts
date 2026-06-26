import { describe, it, expect } from 'vitest'
import crypto from 'crypto'
import LZString from 'lz-string'
import { generateBpjsHeaders, decryptBpjsResponse } from '../lib/bpjs'

// Setup process env mock values for testing
process.env.BPJS_CONS_ID = '12345'
process.env.BPJS_SECRET_KEY = 'secret123'
process.env.BPJS_USER_KEY_VCLAIM = 'vclaimkey'
process.env.BPJS_USER_KEY_ANTROL = 'antrolkey'

describe('BPJS Bridging Core Library', () => {
  describe('generateBpjsHeaders', () => {
    it('should generate valid BPJS signature headers', () => {
      const timestamp = '1719050000'
      const headers = generateBpjsHeaders('vclaim', timestamp)

      expect(headers['X-cons-id']).toBe('12345')
      expect(headers['X-timestamp']).toBe(timestamp)
      expect(headers['user_key']).toBe('vclaimkey')
      
      // Calculate expected signature manually: HMAC-SHA256 of "12345&1719050000" using "secret123"
      const expectedData = '12345&1719050000'
      const expectedSignature = crypto
        .createHmac('sha256', 'secret123')
        .update(expectedData)
        .digest('base64')

      expect(headers['X-signature']).toBe(expectedSignature)
    })

    it('should generate headers for antrol service type', () => {
      const headers = generateBpjsHeaders('antrol')
      expect(headers['user_key']).toBe('antrolkey')
    })
  })

  describe('decryptBpjsResponse', () => {
    it('should correctly decrypt AES-256-CBC and decompress LZ-String response', () => {
      const consId = '12345'
      const secretKey = 'secret123'
      const timestamp = '1719050000'
      const plainTextPayload = JSON.stringify({
        metaData: { code: '200', message: 'Ok' },
        response: { peserta: { nama: 'Rian Hidayat', nik: '327325' } }
      })

      // 1. Compress with LZ-String
      const compressed = LZString.compressToEncodedURIComponent(plainTextPayload)

      // 2. Encrypt with AES-256-CBC
      const keyString = `${consId}${secretKey}${timestamp}`
      const keyHash = crypto.createHash('sha256').update(keyString).digest()
      const iv = keyHash.subarray(0, 16)

      const cipher = crypto.createCipheriv('aes-256-cbc', keyHash, iv)
      let encrypted = cipher.update(compressed, 'utf8', 'base64')
      encrypted += cipher.final('base64')

      // 3. Call decryptBpjsResponse to decrypt and decompress
      const decryptedResult = decryptBpjsResponse(encrypted, timestamp)

      // 4. Assertions
      expect(decryptedResult).toBe(plainTextPayload)
      const parsed = JSON.parse(decryptedResult)
      expect(parsed.response.peserta.nama).toBe('Rian Hidayat')
    })

    it('should return empty string if input is empty', () => {
      const result = decryptBpjsResponse('', '1719050000')
      expect(result).toBe('')
    })
  })
})
