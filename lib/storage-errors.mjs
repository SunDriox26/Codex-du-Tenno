// Les erreurs de @vercel/blob ont toutes « Error » comme nom : leur vrai nom est celui de leur classe.
export const storageErrorName=e=>/^Blob/.test(e?.name||'')?e.name:e?.constructor?.name||'';
