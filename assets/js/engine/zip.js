/* Studio CarPlay — écriture d'archives ZIP sans dépendance (méthode « stockée », noms UTF-8).
   Utilisé pour les livraisons : pack de widgets, images, guide d'installation. */
(function (SC) {
  "use strict";
  const TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  const crc32 = (u8) => { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = TABLE[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const dos = (d) => ({
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  });

  SC.zip = {
    crc32,
    /* files : [{ name: "dossier/fichier.png", data: Blob | Uint8Array | string }] */
    async create(files) {
      const enc = new TextEncoder();
      const parts = [], central = [];
      let offset = 0;
      const now = dos(new Date());
      const seen = new Set();
      for (const f of files) {
        let name = String(f.name).replace(/^\/+/, "");
        while (seen.has(name)) name = name.replace(/(\.[^.]+)?$/, (m) => "-2" + m);
        seen.add(name);
        const data = f.data instanceof Uint8Array ? f.data : typeof f.data === "string" ? enc.encode(f.data) : new Uint8Array(await f.data.arrayBuffer());
        const nb = enc.encode(name), crc = crc32(data);
        const lh = new DataView(new ArrayBuffer(30));
        lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
        lh.setUint16(10, now.time, true); lh.setUint16(12, now.date, true); lh.setUint32(14, crc, true);
        lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, nb.length, true); lh.setUint16(28, 0, true);
        parts.push(lh, nb, data);
        const ch = new DataView(new ArrayBuffer(46));
        ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
        ch.setUint16(12, now.time, true); ch.setUint16(14, now.date, true); ch.setUint32(16, crc, true);
        ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, nb.length, true);
        ch.setUint16(30, 0, true); ch.setUint16(32, 0, true); ch.setUint16(34, 0, true); ch.setUint16(36, 0, true);
        ch.setUint32(38, 0, true); ch.setUint32(42, offset, true);
        central.push(ch, nb);
        offset += 30 + nb.length + data.length;
      }
      const cdSize = central.reduce((a, p) => a + p.byteLength, 0);
      const end = new DataView(new ArrayBuffer(22));
      end.setUint32(0, 0x06054b50, true); end.setUint16(4, 0, true); end.setUint16(6, 0, true);
      end.setUint16(8, seen.size, true); end.setUint16(10, seen.size, true);
      end.setUint32(12, cdSize, true); end.setUint32(16, offset, true); end.setUint16(20, 0, true);
      return new Blob([...parts, ...central, end], { type: "application/zip" });
    },
  };
})(window.SC);
