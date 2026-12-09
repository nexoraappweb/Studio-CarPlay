/* Studio CarPlay — PDF d'une page à partir d'un canvas (repris de l'export PDF existant, sans dépendance). */
(function (SC) {
  "use strict";
  SC.pdf = {
    async fromCanvas(canvas, W = canvas.width, H = canvas.height) {
      const jb = await SC.util.canvasToBlob(canvas, "image/jpeg", 0.92);
      const jd = new Uint8Array(await jb.arrayBuffer());
      const en = new TextEncoder(), parts = [], of = [];
      let len = 0;
      const put = (x) => { const u = typeof x === "string" ? en.encode(x) : x; parts.push(u); len += u.length; };
      const obj = (n, body) => { of[n] = len; put(`${n} 0 obj\n${body}\nendobj\n`); };
      put("%PDF-1.4\n");
      obj(1, "<</Type/Catalog/Pages 2 0 R>>");
      obj(2, "<</Type/Pages/Kids[3 0 R]/Count 1>>");
      obj(3, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>`);
      of[4] = len;
      put(`4 0 obj\n<</Type/XObject/Subtype/Image/Width ${canvas.width}/Height ${canvas.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jd.length}>>\nstream\n`);
      put(jd);
      put("\nendstream\nendobj\n");
      const cs = `q ${W} 0 0 ${H} 0 0 cm /I Do Q`;
      obj(5, `<</Length ${cs.length}>>\nstream\n${cs}\nendstream`);
      const xr = len;
      put("xref\n0 6\n0000000000 65535 f \n" + [1, 2, 3, 4, 5].map((n) => String(of[n]).padStart(10, "0") + " 00000 n \n").join("") + `trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`);
      return new Blob(parts, { type: "application/pdf" });
    },
  };
})(window.SC);
