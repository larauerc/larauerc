// ZIP sem compressão (JPEG já está comprimido). Limite do portal: 150 MiB.
// Nomes em UTF-8, CRC32 e offsets ZIP32. Sem dependências externas.
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
export function crc32(bytes){let crc=0xffffffff;for(const b of bytes)crc=table[(crc^b)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;}
export async function makeZip(files){
  const local=[],central=[],used=new Set();let offset=0,centralSize=0;
  for(const file of files){
    let name=file.name.replace(/[\\/\x00-\x1f]/g,"_")||"foto.jpg",n=1,base=name;
    while(used.has(name.toLowerCase()))name=String(++n)+"-"+base;used.add(name.toLowerCase());
    const b=new TextEncoder().encode(name);const bytes=new Uint8Array(await file.blob.arrayBuffer()),size=bytes.length,crc=crc32(bytes);
    const l=new Uint8Array(30+b.length),lv=new DataView(l.buffer);
    lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x800,true);lv.setUint16(12,33,true);lv.setUint32(14,crc,true);lv.setUint32(18,size,true);lv.setUint32(22,size,true);lv.setUint16(26,b.length,true);l.set(b,30);
    const c=new Uint8Array(46+b.length),cv=new DataView(c.buffer);
    cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint16(14,33,true);cv.setUint32(16,crc,true);cv.setUint32(20,size,true);cv.setUint32(24,size,true);cv.setUint16(28,b.length,true);cv.setUint32(42,offset,true);c.set(b,46);
    local.push(l,file.blob);central.push(c);offset+=l.length+size;centralSize+=c.length;
  }
  const end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);return new Blob([...local,...central,end],{type:"application/zip"});
}
