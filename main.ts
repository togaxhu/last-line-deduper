import { readdirSync, readFileSync, writeFileSync } from "node:fs";

// Walk the buffer backwards, so the first time a line is met is its last
// occurrence. Lines are hashed over all their bytes during the scan and
// looked up in an open-addressing table of offsets into the buffer; a
// candidate is only a duplicate after every byte compares equal, so
// hash-collision lines stay distinct. Kept lines are moved together in
// place towards the end of the buffer (the table points at those copies,
// which later moves never overwrite), and the compacted suffix is written
// in one write. No decoding, so a byte-order mark is preserved as bytes.
const fileName = readdirSync("/input")[0];
const buffer = readFileSync("/input/" + fileName);
const length = buffer.length;

let capacity = 1024;
while (capacity < length / 6) capacity *= 2;
let mask = capacity - 1;
let starts = new Int32Array(capacity).fill(-1);
let count = 0;
let limit = capacity - (capacity >> 3);

let writeEnd = length;
let end = length - 1;
while (end >= 0) {
  let hash = 2166136261;
  let i = end - 1;
  while (i >= 0) {
    const byte = buffer[i];
    if (byte === 10) break;
    hash = Math.imul(hash ^ byte, 16777619);
    i--;
  }
  const start = i + 1;
  const lineLength = end - start;
  hash = Math.imul(hash ^ lineLength, 2654435761);
  const unsignedHash = hash >>> 0;
  let slot = (unsignedHash ^ (unsignedHash >>> 16)) & mask;
  let duplicate = false;
  while (true) {
    const otherStart = starts[slot];
    if (otherStart === -1) break;
    // Same length only if the stored line ends exactly there; the byte
    // compare below then decides, and stops at the stored line's LF if
    // the lengths differ after all.
    if (buffer[otherStart + lineLength] === 10) {
      let j = 0;
      while (j < lineLength && buffer[start + j] === buffer[otherStart + j]) j++;
      if (j === lineLength) { duplicate = true; break; }
    }
    slot = (slot + 1) & mask;
  }
  if (!duplicate) {
    const destination = writeEnd - lineLength - 1;
    if (destination !== start) {
      for (let j = lineLength; j >= 0; j--) buffer[destination + j] = buffer[start + j];
    }
    writeEnd = destination;
    starts[slot] = destination;
    if (++count > limit) {
      const oldStarts = starts;
      capacity *= 2;
      mask = capacity - 1;
      limit = capacity - (capacity >> 3);
      starts = new Int32Array(capacity).fill(-1);
      for (let k = 0; k < oldStarts.length; k++) {
        const oldStart = oldStarts[k];
        if (oldStart === -1) continue;
        let oldEnd = oldStart;
        while (buffer[oldEnd] !== 10) oldEnd++;
        let oldHash = 2166136261;
        for (let j = oldEnd - 1; j >= oldStart; j--) {
          oldHash = Math.imul(oldHash ^ buffer[j], 16777619);
        }
        oldHash = Math.imul(oldHash ^ (oldEnd - oldStart), 2654435761);
        let newSlot = (oldHash ^ (oldHash >>> 16)) & mask;
        while (starts[newSlot] !== -1) newSlot = (newSlot + 1) & mask;
        starts[newSlot] = oldStart;
      }
    }
  }
  end = i;
}
writeFileSync("/output/" + fileName.replace(".in", ".out"), buffer.subarray(writeEnd));
