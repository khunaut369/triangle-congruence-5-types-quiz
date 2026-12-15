/**
 * ============================================================================
 * Google Apps Script สำหรับรับข้อมูลผลการเล่นเกมตอบคำถามลง Google Sheets
 * เรื่อง: ความเท่ากันทุกประการของรูปสามเหลี่ยม ด้วยความสัมพันธ์ 5 แบบ
 * ============================================================================
 * วิธีติดตั้ง:
 * 1. เปิด Google Sheets ที่ต้องการเก็บข้อมูล
 * 2. ไปที่เมนู ส่วนขยาย (Extensions) -> Apps Script
 * 3. ลบโค้ดเดิมทั้งหมด แล้วคัดลอกโค้ดในไฟล์นี้ไปวางทั้งหมด แล้วกดบันทึก (Ctrl+S)
 * 4. กดปุ่ม "ทำให้ใช้งานได้" (Deploy) -> "การทำให้ใช้งานได้รายการใหม่" (New deployment)
 * 5. เลือกประเภทเป็น "เว็บแอป" (Web app)
 *    - ดำเนินการในฐานะ (Execute as): ฉัน (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง (Who has access): ทุกคน (Anyone)
 * 6. กด "ทำให้ใช้งานได้" (Deploy) -> อนุญาตสิทธิ์ (Authorize access)
 * 7. คัดลอก "URL ของเว็บแอป" (ลงท้ายด้วย /exec) ไปวางในไฟล์ config.js ช่อง webAppUrl
 * ============================================================================
 */

var DEFAULT_SHEET_NAME = "ผลการเล่น";
var BASE_HEADERS = [
  "เวลาที่เริ่มกดเล่น",
  "ชื่อที่ตั้ง",
  "คะแนนรวมสุทธิ",
  "จำนวนข้อที่เล่น",
  "เวลาที่ใช้เฉลี่ยทุกข้อ (วินาที)"
];

/**
 * ตรวจสอบสถานะการเชื่อมต่อเมื่อเปิด URL ของเว็บแอปบนเบราว์เซอร์โดยตรง
 */
function doGet() {
  return createJsonResponse({
    status: "ok",
    message: "Google Sheets Quiz Endpoint พร้อมใช้งานแล้ว"
  });
}

/**
 * รับข้อมูลผลการเล่นที่ส่งมาจากหน้าเว็บเกมแบบ POST
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    // ป้องกันการเขียนชนกันเมื่อมีนักเรียนจบเกมพร้อมกันหลายคน
    lock.waitLock(15000);

    var rawBody = e && e.postData && e.postData.contents ? e.postData.contents : "";
    if (!rawBody) {
      return createJsonResponse({ status: "error", message: "ไม่พบข้อมูลที่ส่งมา" });
    }

    var data = JSON.parse(rawBody);

    // ป้องกันการบันทึกแถวซ้ำจากการส่งซ้ำ (Deduplication ด้วย submissionId)
    var submissionId = data.submissionId ? String(data.submissionId) : "";
    var cache = CacheService.getScriptCache();
    if (submissionId && cache.get("sub_" + submissionId)) {
      return createJsonResponse({ status: "ok", duplicate: true, message: "บันทึกข้อมูลนี้ไปแล้ว" });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetName = (data.sheetName && String(data.sheetName).trim()) || DEFAULT_SHEET_NAME;
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }

    var questionAccuracies = Array.isArray(data.questionAccuracies) ? data.questionAccuracies : [];
    var questionHeaders = [];
    for (var i = 0; i < questionAccuracies.length; i++) {
      var item = questionAccuracies[i];
      var label = item && item.label ? String(item.label) : "ความแม่นยำข้อที่ " + (i + 1);
      questionHeaders.push(label);
    }

    var fullHeaders = BASE_HEADERS.concat(questionHeaders);
    ensureHeaders(sheet, fullHeaders);

    // เตรียมข้อมูล 1 แถวสำหรับบันทึก
    var rowValues = [
      data.startedAt || "",
      data.playerName || "",
      Number(data.finalScore) || 0,
      Number(data.answeredTotal) || 0,
      Number(data.avgTimeSec) || 0
    ];

    for (var j = 0; j < questionAccuracies.length; j++) {
      var qItem = questionAccuracies[j];
      var ratio = qItem && typeof qItem.accuracyRatio === "number" ? qItem.accuracyRatio : 0;
      // จำกัดช่วงให้อยู่ระหว่าง 0 ถึง 1 (0% ถึง 100%)
      ratio = Math.max(0, Math.min(1, ratio));
      rowValues.push(ratio);
    }

    var nextRow = sheet.getLastRow() + 1;
    var rowRange = sheet.getRange(nextRow, 1, 1, rowValues.length);
    rowRange.setValues([rowValues]);

    // จัดรูปแบบตัวเลขของแถวที่เพิ่งบันทึก
    sheet.getRange(nextRow, 1).setNumberFormat("@");        // เวลาที่เริ่มกดเล่น (ข้อความชัดเจน)
    sheet.getRange(nextRow, 3).setNumberFormat("#,##0");    // คะแนนรวมสุทธิ
    sheet.getRange(nextRow, 4).setNumberFormat("#,##0");    // จำนวนข้อที่เล่น
    sheet.getRange(nextRow, 5).setNumberFormat("0.00");     // เวลาที่ใช้เฉลี่ย (วินาที)

    if (questionAccuracies.length > 0) {
      // แสดงผลเป็นเปอร์เซ็นต์ เช่น 0.00%, 66.67%, 100.00% (และยังคงเป็นตัวเลขให้ใช้สูตร =AVERAGE ได้)
      sheet.getRange(nextRow, BASE_HEADERS.length + 1, 1, questionAccuracies.length)
        .setNumberFormat("0.00%");
    }

    if (submissionId) {
      cache.put("sub_" + submissionId, "1", 600); // จำไว้ 10 นาทีกันซ้ำ
    }

    return createJsonResponse({
      status: "ok",
      row: nextRow,
      message: "บันทึกผลการเล่นลง Google Sheets สำเร็จ"
    });
  } catch (err) {
    return createJsonResponse({
      status: "error",
      message: err && err.message ? err.message : String(err)
    });
  } finally {
    try {
      lock.releaseLock();
    } catch (_) {}
  }
}

/**
 * สร้างหัวตารางอัตโนมัติ (และขยายคอลัมน์เพิ่มให้อัตโนมัติหากผู้สร้างเพิ่มข้อคำถามภายหลัง)
 */
function ensureHeaders(sheet, fullHeaders) {
  if (sheet.getLastRow() === 0) {
    var headerRange = sheet.getRange(1, 1, 1, fullHeaders.length);
    headerRange.setValues([fullHeaders]);
    styleHeaderRange(headerRange);
    sheet.setFrozenRows(1);
    return;
  }

  var currentLastCol = sheet.getLastColumn();
  if (currentLastCol < fullHeaders.length) {
    var addedHeaders = fullHeaders.slice(currentLastCol);
    var newRange = sheet.getRange(1, currentLastCol + 1, 1, addedHeaders.length);
    newRange.setValues([addedHeaders]);
    styleHeaderRange(newRange);
  }
}

function styleHeaderRange(range) {
  range
    .setFontWeight("bold")
    .setBackground("#4f46e5")
    .setFontColor("#ffffff")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle");
}

function createJsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
