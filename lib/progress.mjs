import * as blob from '@vercel/blob';
import { tokenId,profilePath } from './security.mjs';
import { EQUIPMENT_KEYS } from './equipment.mjs';
import { FICHE_IDS } from './fiche-ids.mjs';
import { storageErrorName } from './storage-errors.mjs';

export const bad=(code,message)=>Object.assign(new Error(message),{code});
export const FAVORITE_LIMIT=300,GOAL_LIMIT=100,QUANTITY_LIMIT=20;
const options={access:'private',useCache:false};
const equipmentPattern=/^eq-[0-9a-f]{20}$/;
const fichePattern=/^(?:(?:item|craft-group)-\d{1,8}|codex-\d{17,20})$/;
const objectRecord=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const positiveQty=q=>Number.isInteger(q)&&q>=1&&q<=QUANTITY_LIMIT;
const storedArray=(arr,pattern,max)=>Array.isArray(arr)&&arr.length<=max&&arr.every(k=>typeof k==='string'&&pattern.test(k));
function validStored(data){
  if(!data||data.version!==1||typeof data.generation!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(data.generation)||!storedArray(data.mastered,equipmentPattern,5000))return false;
  if(data.favorites!==undefined&&!storedArray(data.favorites,fichePattern,FAVORITE_LIMIT))return false;
  if(data.goals!==undefined){
    if(!objectRecord(data.goals))return false;
    const entries=Object.entries(data.goals);
    if(entries.length>GOAL_LIMIT||!entries.every(([key,q])=>equipmentPattern.test(key)&&positiveQty(q)))return false;
  }
  return true;
}
export function createRepository(sdk=blob){
 const read=async id=>{const path=profilePath(id),r=await sdk.get(path,options);if(!r)return null;if(r.statusCode!==200||!r.blob?.etag||r.blob.size>150000)throw Error('storage');const data=await new Response(r.stream).json();if(!validStored(data))throw Error('invalid stored profile');return {data,etag:r.blob.etag,path};};
 const write=(id,data,etag)=>sdk.put(profilePath(id),JSON.stringify(data),{access:'private',addRandomSuffix:false,allowOverwrite:!!etag,contentType:'application/json',cacheControlMaxAge:60,...(etag?{ifMatch:etag}:{})});
 async function ensure(id){let found=await read(id);if(found)return found.data;const data={version:1,generation:tokenId(),mastered:[],favorites:[],goals:{},updatedAt:new Date().toISOString()};try{await write(id,data,null);return data}catch(e){found=await read(id);if(found)return found.data;throw e;}}
 async function authenticated(id,generation){const r=await read(id);if(!r||r.data.generation!==generation)throw bad(401,'Session expirée.');return r}
 async function save(id,generation,changes,extras={}){
   const {favoriteChanges=[],goalChanges=[]}=extras;
   for(let i=0;i<3;i++){
     const r=await authenticated(id,generation);
     const m=new Set(r.data.mastered),f=new Set(r.data.favorites||[]),g=new Map(Object.entries(r.data.goals||{}));
     for(const c of changes)c.mastered?m.add(c.key):m.delete(c.key);
     for(const c of favoriteChanges)c.favorite?f.add(c.id):f.delete(c.id);
     for(const c of goalChanges)c.quantity?g.set(c.key,c.quantity):g.delete(c.key);
     if(f.size>FAVORITE_LIMIT)throw bad(400,'Tu peux enregistrer au maximum '+FAVORITE_LIMIT+' favoris.');
     if(g.size>GOAL_LIMIT)throw bad(400,'Tu peux enregistrer au maximum '+GOAL_LIMIT+' objectifs de farm.');
     const mastered=[...m].sort(),favorites=[...f].sort(),goals=Object.fromEntries([...g].sort(([a],[b])=>a.localeCompare(b)));
     const unchanged=JSON.stringify(mastered)===JSON.stringify([...r.data.mastered].sort())
       &&JSON.stringify(favorites)===JSON.stringify([...(r.data.favorites||[])].sort())
       &&g.size===Object.keys(r.data.goals||{}).length&&[...g].every(([key,q])=>q===r.data.goals?.[key]);
     if(unchanged)return r.data;
     const next={...r.data,mastered,favorites,goals,updatedAt:new Date().toISOString()};
     try{await write(id,next,r.etag);return next}catch(e){if(storageErrorName(e)!=='BlobPreconditionFailedError')throw e;}
   }
   throw bad(409,'Modification simultanée. Réessaie.');
 }
 async function remove(id,generation){const r=await authenticated(id,generation);await sdk.del(r.path,{ifMatch:r.etag});}
 return {read,ensure,authenticated,save,remove};
}

function parseList(raw,{keys,keyField,valueField,valid,max,message,optional=false}){
 if(optional&&raw===undefined)return [];
 if(!Array.isArray(raw)||(!optional&&raw.length<1)||raw.length>max)throw bad(400,'Liste invalide.');
 const seen=new Set();
 return raw.map(x=>{
   if(!objectRecord(x)||!keys.has(x[keyField])||!valid(x[valueField])||seen.has(x[keyField]))throw bad(400,message);
   seen.add(x[keyField]);
   return {[keyField]:x[keyField],[valueField]:x[valueField]};
 });
}
const masteryRules={keys:EQUIPMENT_KEYS,keyField:'key',valueField:'mastered',valid:v=>typeof v==='boolean',max:EQUIPMENT_KEYS.size,message:'Objet ou état invalide.'};
export const parseChanges=raw=>parseList(raw,masteryRules);
export function parseProfileChanges(raw){
 const changes=parseList(raw.changes,{...masteryRules,optional:true});
 const favoriteChanges=parseList(raw.favoriteChanges,{keys:FICHE_IDS,keyField:'id',valueField:'favorite',valid:v=>typeof v==='boolean',max:FAVORITE_LIMIT*2,message:'Fiche ou favori invalide.',optional:true});
 const goalChanges=parseList(raw.goalChanges,{keys:EQUIPMENT_KEYS,keyField:'key',valueField:'quantity',valid:v=>v===0||positiveQty(v),max:GOAL_LIMIT*2,message:'Objet ou quantité invalide.',optional:true});
 if(!changes.length&&!favoriteChanges.length&&!goalChanges.length)throw bad(400,'Aucune modification à sauvegarder.');
 return {changes,favoriteChanges,goalChanges};
}
export const repo=createRepository();
export function view(data){
 return {
   mastered:data.mastered.filter(k=>EQUIPMENT_KEYS.has(k)),
   favorites:(data.favorites||[]).filter(id=>FICHE_IDS.has(id)),
   goals:Object.fromEntries(Object.entries(data.goals||{}).filter(([k])=>EQUIPMENT_KEYS.has(k))),
   updatedAt:data.updatedAt
 };
}
