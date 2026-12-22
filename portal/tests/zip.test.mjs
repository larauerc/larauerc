import test from "node:test";
import assert from "node:assert/strict";
import {makeZip,crc32} from "../public/zip.js";
test("CRC32 e ZIP com nomes únicos",async()=>{assert.equal(crc32(new TextEncoder().encode("123456789")),0xcbf43926);
 const zip=await makeZip([{name:"foto.jpg",blob:new Blob(["abc"])},{name:"foto.jpg",blob:new Blob(["xyz"])}]);
 const b=new Uint8Array(await zip.arrayBuffer()),v=new DataView(b.buffer);assert.equal(v.getUint32(0,true),0x04034b50);assert.equal(v.getUint32(b.length-22,true),0x06054b50);assert.equal(v.getUint16(b.length-12,true),2);assert.ok(new TextDecoder().decode(b).includes("2-foto.jpg"));});
