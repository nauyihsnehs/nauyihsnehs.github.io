import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";

const fileError = (code, value) => Object.assign(new Error(`${value}: ${code}`), {
  code,
  params: { source: value },
});

export const readPublicationMarkdown = (value, projectRoot) => {
  if (value === undefined || value === "") return "";
  if (typeof value !== "string" || !/^src\/papers\/[a-z0-9][a-z0-9-]*\.md$/.test(value)) {
    throw fileError("markdownPath", value);
  }
  const absolute = path.resolve(projectRoot, value);
  const directory = `${path.resolve(projectRoot, "src/papers")}${path.sep}`;
  if (!existsSync(absolute)) throw fileError("markdownMissing", value);
  try {
    if (!realpathSync(absolute).startsWith(directory) || !statSync(absolute).isFile()) {
      throw fileError("markdownPath", value);
    }
    return readFileSync(absolute, "utf8");
  } catch (error) {
    if (error.code === "markdownPath") throw error;
    throw fileError("markdownRead", value);
  }
};

export const loadPublicationBodies = (content, projectRoot) => {
  const publications = content.sections.find(({ id }) => id === "publications");
  return new Map((publications?.items || []).map((item) => [
    item.id,
    readPublicationMarkdown(item.bodyMarkdownPath, projectRoot),
  ]));
};

export const readMarkdownImage = (value, publicRoot) => {
  if (path.extname(value).toLowerCase() !== ".webp") return undefined;
  const absolute = path.resolve(publicRoot, value);
  const directory = `${path.resolve(publicRoot)}${path.sep}`;
  try {
    if (!realpathSync(absolute).startsWith(directory)) throw new Error("Outside public directory");
    const buffer = readFileSync(absolute);
    if (buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WEBP") {
      throw new Error("Invalid WebP header");
    }
    for (let offset = 12; offset + 8 <= buffer.length;) {
      const type = buffer.toString("ascii", offset, offset + 4);
      const length = buffer.readUInt32LE(offset + 4);
      const start = offset + 8;
      if (start + length > buffer.length) throw new Error("Truncated WebP chunk");
      if (type === "VP8X" && length >= 10) {
        return { width: buffer.readUIntLE(start + 4, 3) + 1, height: buffer.readUIntLE(start + 7, 3) + 1 };
      }
      if (type === "VP8L" && length >= 5 && buffer[start] === 0x2f) {
        const bits = buffer.readUInt32LE(start + 1);
        return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
      }
      if (type === "VP8 " && length >= 10 && buffer.toString("hex", start + 3, start + 6) === "9d012a") {
        return { width: buffer.readUInt16LE(start + 6) & 0x3fff, height: buffer.readUInt16LE(start + 8) & 0x3fff };
      }
      offset = start + length + (length % 2);
    }
    throw new Error("Missing WebP dimensions");
  } catch {
    throw Object.assign(new Error(`Cannot read WebP dimensions: ${value}`), {
      code: "markdownImageDimensions", params: { value },
    });
  }
};
