import { EncryptJWT, jwtDecrypt } from 'jose';
import { createHmac, randomBytes } from 'node:crypto';
// Only deployment configuration can establish the trusted host and redirect.
function configuredOrigin(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === value ? url.origin : '';
  } catch {
    return '';
  }
}
export const ORIGIN = configuredOrigin(process.env.CODEX_ORIGIN);
const expectedCallback = ORIGIN ? ORIGIN + '/api/discord-callback' : '';
const configuredCallback = process.env.DISCORD_REDIRECT_URI || expectedCallback;
export const CALLBACK = configuredCallback === expectedCallback ? configuredCallback : '';
const trustedHost = ORIGIN ? new URL(ORIGIN).host : '';
export const SESSION='__Secure-codex_profile',STATE='__Secure-codex_oauth';
export const signInAvailable=()=>Boolean(ORIGIN&&CALLBACK&&/^\d{17,20}$/.test(process.env.DISCORD_CLIENT_ID||'')&&process.env.DISCORD_CLIENT_SECRET&&/^[a-f0-9]{64}$/i.test(process.env.PROFILE_SESSION_SECRET||'')&&/^[a-f0-9]{64}$/i.test(process.env.PROFILE_STORAGE_KEY||'')&&process.env.BLOB_READ_WRITE_TOKEN);
export function sessionKey(){const x=process.env.PROFILE_SESSION_SECRET;if(!/^[a-f0-9]{64}$/i.test(x||''))throw Error('configuration');return Buffer.from(x,'hex')}
export function tokenId(){return randomBytes(32).toString('base64url')}
export function profilePath(id){if(!/^\d{17,20}$/.test(id))throw Error('invalid identity');const k=process.env.PROFILE_STORAGE_KEY;if(!/^[a-f0-9]{64}$/i.test(k||''))throw Error('configuration');return 'progress/v1/'+createHmac('sha256',Buffer.from(k,'hex')).update('discord:'+id).digest('hex')+'.json'}
export async function seal(data,kind,ttl){return new EncryptJWT(data).setProtectedHeader({alg:'dir',enc:'A256GCM'}).setIssuedAt().setIssuer(ORIGIN).setAudience('codex-'+kind).setExpirationTime(ttl).encrypt(sessionKey())}
export async function openToken(value,kind){try{if(typeof value!=='string'||value.length>4000)return null;return (await jwtDecrypt(value,sessionKey(),{issuer:ORIGIN,audience:'codex-'+kind,keyManagementAlgorithms:['dir'],contentEncryptionAlgorithms:['A256GCM']})).payload}catch{return null}}
export const getCookie=(req,name)=>{const all=(req.headers.cookie||'').split(';');for(const pair of all){const p=pair.trim();if(p.startsWith(name+'='))return p.slice(name.length+1)}return ''};
export function cookie(name,value,age){return name+'='+value+'; Path=/api/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Lax'}
export function clearCookie(name){return cookie(name,'',0)}
export function headers(res){res.setHeader('Cache-Control','private, no-store, max-age=0');res.setHeader('Vercel-CDN-Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Robots-Tag','noindex, nofollow');res.setHeader('Vary','Cookie')}
export function json(res,status,body){headers(res);res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(body))}
export function redirect(res,path){headers(res);res.statusCode=303;res.setHeader('Location',path);res.end()}
export const postOrigin=req=>Boolean(ORIGIN) && req.headers.origin===ORIGIN && /^application\/json(?:;|$)/i.test(req.headers['content-type']||'') && Number(req.headers['content-length']||0)<=65000;
export const canonical=req=>Boolean(trustedHost && req.headers.host === trustedHost);
