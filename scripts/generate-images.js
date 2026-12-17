/*
 * Generates heavy-but-realistic PNGs (gradient + grain) into ../images/, sized like typical WordPress uploads.
 * No dependencies. Usage: node scripts/generate-images.js [count=12] [width=1920] [height=1280] [maxMB=1.5]
 * Grain starts strong and is lowered until each file fits under maxMB, so every image is as heavy as allowed.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const [count = 12, width = 1920, height = 1280, maxMB = 1.5] = process.argv.slice(2).map(Number);
const out = path.join(__dirname, '..', 'images');
fs.mkdirSync(out, {recursive: true});

const CRC = Array.from({length: 256}, (_, n) => {
    for(let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
});
const crc32 = buf => {
    let c = 0xffffffff;
    for(const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
};
console.assert(crc32(Buffer.from('IEND')) === 0xae426082, 'crc32 self-check');

const chunk = (type, data) => {
    const len = Buffer.alloc(4), crc = Buffer.alloc(4), td = Buffer.concat([Buffer.from(type), data]);
    len.writeUInt32BE(data.length);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
};

const png = (w, h, hue, grain) => {
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0);
    ihdr.writeUInt32BE(h, 4);
    ihdr[8] = 8;  // bit depth
    ihdr[9] = 2;  // RGB
    const raw = Buffer.alloc((w * 3 + 1) * h);
    const [r0, g0, b0] = [Math.sin(hue) * 127 + 128, Math.sin(hue + 2) * 127 + 128, Math.sin(hue + 4) * 127 + 128];
    const px = Buffer.alloc(w * 3), c = v => Math.max(0, Math.min(255, Math.round(v)));
    let o = 0;
    for(let y = 0; y < h; y++){
        for(let x = 0, p = 0; x < w; x++){
            const t = (x / w + y / h) / 2, n = (Math.random() - .5) * grain;
            px[p++] = c(r0 * (1 - t) + 40 * t + n);
            px[p++] = c(g0 * t + 60 * (1 - t) + n);
            px[p++] = c(b0 + n);
        }
        raw[o++] = 1; // filter: Sub (delta to the left pixel) makes the gradient compress well
        for(let i = 0; i < px.length; i++) raw[o++] = px[i] - (i >= 3 ? px[i - 3] : 0);
    }
    return Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, {level: 9})), chunk('IEND', Buffer.alloc(0))
    ]);
};

let total = 0;
for(let i = 0; i < count; i++){
    const file = path.join(out, `heavy-${String(i).padStart(2, '0')}.png`);
    let grain = 64, buf;
    while((buf = png(width, height, i * 0.9, grain)).length > maxMB * 1048576 && grain > 1) grain = Math.floor(grain * .8);
    fs.writeFileSync(file, buf);
    total += buf.length;
    console.log(`${path.basename(file)}  ${(buf.length / 1048576).toFixed(2)} MB  ${width}×${height}  grain ${grain}`);
}
console.log(`total ${(total / 1048576).toFixed(0)} MB in ${out}`);
