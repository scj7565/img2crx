// 테마 생성 로직 (화면과 무관한 부분)
"use strict";

// 최대화한 창에서 브라우저는 상단 이미지를 16행부터 그린다 (실측)
const FRAME_OFFSET = 16;

// 최대화한 창의 크기에서 테두리 두께와 상단 UI 높이를 구한다.
// 실측: 크롬 (0, 121/87), Edge (4, 114/80)
function layoutFromWindow(outerWidth, outerHeight, innerWidth, innerHeight) {
  const border = Math.round((outerWidth - innerWidth) / 2);
  return { border, top: outerHeight - innerHeight - border };
}

// 새 탭에서 페이지가 차지하는 영역
function ntpRect({ workWidth, workHeight, top, border }) {
  return { x: border, y: top, width: workWidth - 2 * border, height: workHeight - top - border };
}

// 비율을 유지한 채 target 을 꽉 채우는 위치. fx, fy 는 0~1 크롭 위치
function coverRect(sourceWidth, sourceHeight, width, height, zoom, fx, fy) {
  const scale = Math.max(width / sourceWidth, height / sourceHeight) * zoom;
  const w = sourceWidth * scale;
  const h = sourceHeight * scale;
  return { x: (width - w) * fx, y: (height - h) * fy, width: w, height: h };
}

function meanColor(rgba) {
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    r += rgba[i];
    g += rgba[i + 1];
    b += rgba[i + 2];
  }
  const count = rgba.length / 4;
  return [r, g, b].map((v) => Math.round(v / count));
}

// 밝은 배경에만 검정을 쓴다
function textColor(rgb) {
  const [r, g, b] = rgb.map((c) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? [0, 0, 0] : [255, 255, 255];
}

function hueSaturation(rgb) {
  const [r, g, b] = rgb.map((c) => c / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta === 0) return [0, 0];
  const saturation = (max + min) / 2 <= 0.5 ? delta / (max + min) : delta / (2 - max - min);
  let hue = max === r ? (g - b) / delta : max === g ? 2 + (b - r) / delta : 4 + (r - g) / delta;
  hue = (((hue / 6) % 1) + 1) % 1;
  return [hue, saturation];
}

function buildManifest(name, barColor, ntpColor) {
  const text = textColor(barColor);
  const [hue, saturation] = hueSaturation(barColor);
  const round = (v) => Math.round(v * 100) / 100;
  return {
    manifest_version: 3,
    name,
    version: "1.0",
    theme: {
      images: {
        theme_frame: "images/theme_frame.png",
        theme_frame_inactive: "images/theme_frame.png",
        theme_toolbar: "images/theme_frame.png",
        theme_ntp_background: "images/theme_ntp_background.png",
      },
      colors: {
        frame: barColor,
        frame_inactive: barColor,
        toolbar: barColor,
        tab_text: text,
        tab_background_text: text,
        bookmark_text: text,
        toolbar_button_icon: text,
        ntp_background: ntpColor,
        ntp_text: textColor(ntpColor),
      },
      tints: { buttons: [round(hue), round(saturation), text[0] ? 0.9 : 0.1] },
      properties: {
        ntp_background_alignment: "center top",
        ntp_background_repeat: "no-repeat",
      },
    },
  };
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

// 압축 없는 ZIP. PNG 는 이미 압축돼 있어 다시 압축할 이득이 거의 없다.
function makeZip(files) {
  const encoder = new TextEncoder();
  const parts = [];
  const central = [];
  let offset = 0;

  const record = (size, fields) => {
    const view = new DataView(new ArrayBuffer(size));
    for (const [position, bytes, value] of fields) {
      if (bytes === 2) view.setUint16(position, value, true);
      else view.setUint32(position, value, true);
    }
    return new Uint8Array(view.buffer);
  };

  for (const [path, data] of Object.entries(files)) {
    const name = encoder.encode(path);
    const crc = crc32(data);
    // 날짜는 1980-01-01 (0x21), 플래그 0x800 은 UTF-8 파일 이름
    const local = record(30, [
      [0, 4, 0x04034b50], [4, 2, 20], [6, 2, 0x800], [12, 2, 0x21],
      [14, 4, crc], [18, 4, data.length], [22, 4, data.length], [26, 2, name.length],
    ]);
    central.push(record(46, [
      [0, 4, 0x02014b50], [4, 2, 20], [6, 2, 20], [8, 2, 0x800], [14, 2, 0x21],
      [16, 4, crc], [20, 4, data.length], [24, 4, data.length], [28, 2, name.length],
      [42, 4, offset],
    ]), name);
    parts.push(local, name, data);
    offset += local.length + name.length + data.length;
  }

  const centralSize = central.reduce((sum, part) => sum + part.length, 0);
  const count = Object.keys(files).length;
  const end = record(22, [
    [0, 4, 0x06054b50], [8, 2, count], [10, 2, count], [12, 4, centralSize], [16, 4, offset],
  ]);

  const all = [...parts, ...central, end];
  const zip = new Uint8Array(all.reduce((sum, part) => sum + part.length, 0));
  let position = 0;
  for (const part of all) {
    zip.set(part, position);
    position += part.length;
  }
  return zip;
}

function newCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// 화면 크기에 맞춘 원본 그림. 투명한 부분은 흰색이 된다
function renderMaster(canvas, image, width, height, zoom, fx, fy) {
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = "high";
  const r = coverRect(image.width, image.height, width, height, zoom, fx, fy);
  context.drawImage(image, r.x, r.y, r.width, r.height);
}

// offset 만큼 아래로 민다. 빈 윗부분은 첫 행들을 뒤집어 채운다
function shiftDown(master, offset) {
  const canvas = newCanvas(master.width, master.height);
  const context = canvas.getContext("2d");
  context.save();
  context.translate(0, offset);
  context.scale(1, -1);
  context.drawImage(master, 0, 0, master.width, offset, 0, 0, master.width, offset);
  context.restore();
  context.drawImage(master, 0, offset);
  return canvas;
}

async function pngBytes(canvas) {
  // 크롬은 테마 이미지를 PNG 로만 읽는다
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("PNG 변환에 실패했습니다");
  return new Uint8Array(await blob.arrayBuffer());
}

// 완성된 master 캔버스로 ZIP 바이트를 만든다
async function buildThemeZip(master, name, layout) {
  const rect = ntpRect(layout);
  const context = master.getContext("2d");
  const bar = meanColor(context.getImageData(0, 0, master.width, layout.top).data);

  const ntp = newCanvas(rect.width, rect.height);
  ntp.getContext("2d").drawImage(
    master, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height);
  // 창이 이미지보다 클 때 드러나는 색은 아래쪽 가장자리에 맞춘다
  const bottom = ntp.getContext("2d").getImageData(0, Math.max(0, rect.height - 20), rect.width, 20);
  const manifest = buildManifest(name, bar, meanColor(bottom.data));

  return makeZip({
    "manifest.json": new TextEncoder().encode(JSON.stringify(manifest, null, 2)),
    "images/theme_frame.png": await pngBytes(shiftDown(master, FRAME_OFFSET)),
    "images/theme_ntp_background.png": await pngBytes(ntp),
  });
}

if (typeof module !== "undefined") {
  module.exports = {
    layoutFromWindow, ntpRect, coverRect, meanColor, textColor, hueSaturation,
    buildManifest, crc32, makeZip,
  };
}
