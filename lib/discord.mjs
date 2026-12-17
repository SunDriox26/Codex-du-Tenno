import * as oauth from 'oauth4webapi';
import { CALLBACK,tokenId,seal,openToken } from './security.mjs';
const AS={issuer:'https://discord.com',authorization_endpoint:'https://discord.com/oauth2/authorize',token_endpoint:'https://discord.com/api/v10/oauth2/token',revocation_endpoint:'https://discord.com/api/v10/oauth2/token/revoke'};
const client=()=>({client_id:process.env.DISCORD_CLIENT_ID,token_endpoint_auth_method:'client_secret_basic'});
const auth=()=>oauth.ClientSecretBasic(process.env.DISCORD_CLIENT_SECRET);
export async function begin(){let state=oauth.generateRandomState(),verifier=oauth.generateRandomCodeVerifier(),challenge=await oauth.calculatePKCECodeChallenge(verifier);const url=new URL(AS.authorization_endpoint);for(const [k,v] of Object.entries({client_id:client().client_id,redirect_uri:CALLBACK,response_type:'code',scope:'identify',state,code_challenge:challenge,code_challenge_method:'S256'}))url.searchParams.set(k,v);
return{url:url.href,flow:await seal({state,verifier},'oauth','10m')}}
export async function finish(url,flow,fetchFn=fetch){const pending=await openToken(flow,'oauth');if(!pending||typeof pending.state!=='string'||typeof pending.verifier!=='string')throw Error('invalid state');
const params=oauth.validateAuthResponse(AS,client(),url,pending.state);
const response=await oauth.authorizationCodeGrantRequest(AS,client(),auth(),params,CALLBACK,pending.verifier,{[oauth.customFetch]:fetchFn,signal:AbortSignal.timeout(10000)});
const tokens=await oauth.processAuthorizationCodeResponse(AS,client(),response);if(tokens.scope&&!tokens.scope.split(' ').includes('identify'))throw Error('scope');
const userResponse=await oauth.protectedResourceRequest(tokens.access_token,'GET',new URL('https://discord.com/api/v10/users/@me'),undefined,undefined,{[oauth.customFetch]:fetchFn,signal:AbortSignal.timeout(10000)});
if(!userResponse.ok)throw Error('identity');const user=await userResponse.json();
if(typeof user.id!=='string'||!/^\d{17,20}$/.test(user.id)||typeof user.username!=='string')throw Error('identity');
 // No access or refresh token is persisted. Revoke both after obtaining identity.
 try{for(const t of new Set([tokens.access_token,tokens.refresh_token].filter(Boolean))){let r=await oauth.revocationRequest(AS,client(),auth(),t,{[oauth.customFetch]:fetchFn,signal:AbortSignal.timeout(2500)});await oauth.processRevocationResponse(r)}}catch{}
 return{id:user.id,name:String(user.global_name||user.username).slice(0,100)};
}
