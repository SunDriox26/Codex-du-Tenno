import test from 'node:test';
import assert from 'node:assert/strict';
import * as blob from '@vercel/blob';
import { storageErrorName } from '../lib/storage-errors.mjs';
test('un conflit d’écriture de la vraie bibliothèque est reconnu',()=>{
  assert.equal(storageErrorName(new blob.BlobPreconditionFailedError()),'BlobPreconditionFailedError');
  assert.equal(storageErrorName(Object.assign(Error('x'),{name:'BlobAlreadyExistsError'})),'BlobAlreadyExistsError');
  assert.equal(storageErrorName(null),'');
});
