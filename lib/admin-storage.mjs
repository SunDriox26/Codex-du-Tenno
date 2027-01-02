import * as blob from '@vercel/blob';
import { storageErrorName } from './storage-errors.mjs';
import {tokenId} from './security.mjs';
import {applyChanges,publicContent,emptyContent,revisionValid,record,conflict,invalid} from './admin-schema.mjs';

// A single ETag-guarded record atomically commits draft + published revision.
// Immutable snapshots are written first. A losing writer can leave an orphan
// snapshot, but it never becomes public or a valid restore target.
export const STATE_PATH='admin/v1/state.json';
export const HISTORY_PREFIX='admin/v1/history/';
const MAX_BYTES=1000000, HISTORY_LIMIT=500;
const initial=()=>({version:1,draft:emptyContent(),published:emptyContent(),history:[]});
const actorOk=x=>typeof x==='string'&&x.length>0&&x.length<=100;
function contentPrivate(data){
  const clean=publicContent(data);
  for(const key of ['updatedBy','publishedBy'])if(actorOk(data[key]))clean[key]=data[key];
  for(const key of ['updatedAt','publishedAt'])if(typeof data[key]==='string'&&Number.isFinite(Date.parse(data[key])))clean[key]=data[key];
  return clean;
}
function validateState(data){
  if(!record(data)||data.version!==1||!Array.isArray(data.history)||data.history.length>HISTORY_LIMIT)throw Error('invalid stored admin state');
  const history=data.history.map(h=>{
    if(!record(h)||!revisionValid(h.revision)||h.revision==='initial'||!actorOk(h.publishedBy)||typeof h.publishedAt!=='string'||!Number.isFinite(Date.parse(h.publishedAt)))throw Error('invalid admin history');
    return {revision:h.revision,publishedBy:h.publishedBy,publishedAt:h.publishedAt};
  });
  if(new Set(history.map(h=>h.revision)).size!==history.length)throw Error('duplicate admin history');
  const draft=contentPrivate(data.draft), published=contentPrivate(data.published);
  if((published.revision==='initial'&&history.length)||(published.revision!=='initial'&&history[0]?.revision!==published.revision))throw Error('invalid published revision');
  return {version:1,draft,published,history};
}
export function createAdminRepository(sdk=blob,{newId=tokenId,now=()=>new Date().toISOString()}={}){
  async function read(path,signal){
    const response=await sdk.get(path,{access:'private',useCache:false,abortSignal:signal});
    if(!response)return null;
    if(response.statusCode!==200||!response.blob?.etag||!Number.isFinite(response.blob.size)||response.blob.size>MAX_BYTES)throw Error('storage');
    const raw=await new Response(response.stream).text();
    if(Buffer.byteLength(raw)>MAX_BYTES)throw Error('storage size');
    return {data:JSON.parse(raw),etag:response.blob.etag};
  }
  function write(path,data,etag){
    const payload=JSON.stringify(data);
    if(Buffer.byteLength(payload)>MAX_BYTES)throw invalid('Stockage admin trop volumineux.');
    return sdk.put(path,payload,{access:'private',addRandomSuffix:false,allowOverwrite:Boolean(etag),contentType:'application/json',cacheControlMaxAge:60,...(etag?{ifMatch:etag}:{})});
  }
  async function state(signal){
    const r=await read(STATE_PATH,signal);
    return r?{data:validateState(r.data),etag:r.etag}:{data:initial(),etag:null};
  }
  function privateView(s){return {draft:s.draft,revision:s.draft.revision,publishedRevision:s.published.revision,history:s.history,canRestoreOriginal:true};}
  async function get(){return privateView((await state()).data);}
  async function published(signal){return publicContent((await state(signal)).data.published);}
  async function change(action,actor){
    const {data:s,etag}=await state();
    if(action.revision!==s.draft.revision)throw conflict();
    const revision=newId(), timestamp=now();
    if(!revisionValid(revision)||revision==='initial')throw Error('invalid generated revision');
    if(action.action==='save'){
      s.draft={...applyChanges(s.draft,action.changes),revision,updatedBy:actor,updatedAt:timestamp};
      delete s.draft.publishedBy;delete s.draft.publishedAt;
    }else if(action.action==='restore'){
      let previous=emptyContent();
      if(action.target!=='initial'){
        if(!s.history.some(h=>h.revision===action.target))throw invalid('Publication inconnue.');
        const r=await read(HISTORY_PREFIX+action.target+'.json');
        if(!r||r.data.revision!==action.target)throw Error('history unavailable');
        previous=publicContent(r.data);
      }
      s.draft={...previous,revision,updatedBy:actor,updatedAt:timestamp};
    }else if(action.action==='publish'){
      const snapshot={...s.draft,revision,publishedBy:actor,publishedAt:timestamp};
      await write(HISTORY_PREFIX+revision+'.json',snapshot,null);
      s.published=snapshot;
      s.draft={...snapshot};
      s.history=[{revision,publishedBy:actor,publishedAt:timestamp},...s.history].slice(0,HISTORY_LIMIT);
    }else throw invalid('Action inconnue.');
    try{await write(STATE_PATH,s,etag)}catch(e){if(['BlobPreconditionFailedError','BlobAlreadyExistsError','BlobPathnameMismatchError'].includes(storageErrorName(e)))throw conflict();
      // Creation races may be represented by a provider-specific already-exists
      // error. Check the current ETag rather than blindly retrying a write.
      if(!etag){const latest=await state();if(latest.etag)throw conflict();}
      throw e;
    }
    return privateView(s);
  }
  return {get,published,change};
}
export const adminRepo=createAdminRepository();
