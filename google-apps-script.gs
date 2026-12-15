/**
 * ============================================================================
 * Google Apps Script สำหรับรับข้อมูลผลการเล่น + ส่งกลับอันดับและตาราง Top 10
 * เรื่อง: ความเท่ากันทุกประการของรูปสามเหลี่ยม ด้วยความสัมพันธ์ 5 แบบ
 * ============================================================================
 * วิธีอัปเดต (กรณีเคย Deploy ไว้แล้ว — ใช้ URL เดิมได้เลยไม่ต้องแก้ config.js):
 * 1. เปิด Google Sheets -> ส่วนขยาย (Extensions) -> Apps Script
 * 2. ลบโค้ดเดิมทั้งหมด แล้ววางโค้ดในไฟล์นี้แทน แล้วกดบันทึก (Ctrl+S)
 * 3. กด "ทำให้ใช้งานได้" (Deploy) -> "จัดการการทำให้ใช้งานได้" (Manage deployments)
 * 4. กดรูปดินสอ (แก้ไข) -> ช่องเวอร์ชันเลือก "เวอร์ชันใหม่" (New version) -> กด "ทำให้ใช้งานได้" (Deploy)
 *
 * วิธีติดตั้งครั้งแรก:
 * 1. เปิด Google Sheets -> ส่วนขยาย (Extensions) -> Apps Script
 * 2. วางโค้ดนี้ทั้งหมด แล้วกดบันทึก (Ctrl+S)
 * 3. กด "ทำให้ใช้งานได้" (Deploy) -> "การทำให้ใช้งานได้รายการใหม่" (New deployment)
 * 4. เลือกประเภท "เว็บแอป" (Web app)
 *    - ดำเนินการในฐานะ (Execute as): ฉัน (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง (Who has access): ทุกคน (Anyone)
 * 5. คัดลอก URL ของเว็บแอป (/exec) ไปวางใน config.js ช่อง webAppUrl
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
 * รองรับการเช็กสถานะเว็บแอป และการดึงตารางอันดับ Top 10 (รองรับทั้ง JSON และ JSONP)
 */
function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  var action = params.action ? String(params.action) : "";
  var callback = params.callback ? String(params.callback) : "";

  if (action === "leaderboard") {
    try {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var sheetName = (params.sheetName && String(params.sheetName).trim()) || DEFAULT_SHEET_NAME;
      var sheet = ss.getSheetByName(sheetName);
      var targetRow = params.row ? Number(params.row) : 0;
      var matchCriteria = {
        rowNum: targetRow,
        startedAt: params.startedAt ? String(params.startedAt) : "",
        playerName: params.playerName ? String(params.playerName) : "",
        finalScore: params.finalScore !== undefined && params.finalScore !== "" ? Number(params.finalScore) : null
      };

      var board = buildLeaderboardData(sheet, matchCriteria);
      return createOutput({
        status: "ok",
        rank: board.rank,
        totalPlayers: board.totalPlayers,
        top10: board.top10
      }, callback);
    } catch (err) {
      return createOutput({
        status: "error",
        message: err && err.message ? err.message : String(err)
      }, callback);
    }
  }

  return createOutput({
    status: "ok",
    version: 2,
    message: "Google Sheets Quiz Endpoint (พร้อมระบบอันดับและ Top 10)"
  }, callback);
}

/**
 * รับข้อมูลผลการเล่นที่ส่งมาจากหน้าเว็บเกมแบบ POST และส่งคืนอันดับ + ตาราง 10 อันดับแรก
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    // ป้องกันการเขียนชนกันเมื่อมีนักเรียนจบเกมพร้อมกันหลายคน
    lock.waitLock(15000);

    var rawBody = e && e.postData && e.postData.contents ? e.postData.contents : "";
    if (!rawBody) {
      return createOutput({ status: "error", message: "ไม่พบข้อมูลที่ส่งมา" });
    }

    var data = JSON.parse(rawBody);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetName = (data.sheetName && String(data.sheetName).trim()) || DEFAULT_SHEET_NAME;
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }

    // ป้องกันการบันทึกแถวซ้ำจากการส่งซ้ำ (Deduplication ด้วย submissionId)
    var submissionId = data.submissionId ? String(data.submissionId) : "";
    var cache = CacheService.getScriptCache();
    var cachedRowStr = submissionId ? cache.get("sub_" + submissionId) : null;
    if (cachedRowStr) {
      var cachedRowNum = Number(cachedRowStr) || 0;
      var dupBoard = buildLeaderboardData(sheet, {
        rowNum: cachedRowNum,
        startedAt: data.startedAt || "",
        playerName: data.playerName || "",
        finalScore: Number(data.finalScore) || 0
      });
      return createOutput({
        status: "ok",
        duplicate: true,
        row: cachedRowNum,
        rank: dupBoard.rank,
        totalPlayers: dupBoard.totalPlayers,
        top10: dupBoard.top10,
        message: "บันทึกข้อมูลนี้ไปแล้ว"
      });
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
      ratio = Math.max(0, Math.min(1, ratio));
      rowValues.push(ratio);
    }

    var nextRow = sheet.getLastRow() + 1;
    var rowRange = sheet.getRange(nextRow, 1, 1, rowValues.length);
    rowRange.setValues([rowValues]);

    // จัดรูปแบบตัวเลขของแถวที่เพิ่งบันทึก
    sheet.getRange(nextRow, 1).setNumberFormat("@");        // เวลาที่เริ่มกดเล่น
    sheet.getRange(nextRow, 3).setNumberFormat("#,##0");    // คะแนนรวมสุทธิ
    sheet.getRange(nextRow, 4).setNumberFormat("#,##0");    // จำนวนข้อที่เล่น
    sheet.getRange(nextRow, 5).setNumberFormat("0.00");     // เวลาที่ใช้เฉลี่ย (วินาที)

    if (questionAccuracies.length > 0) {
      sheet.getRange(nextRow, BASE_HEADERS.length + 1, 1, questionAccuracies.length)
        .setNumberFormat("0.00%");
    }

    SpreadsheetApp.flush();

    if (submissionId) {
      cache.put("sub_" + submissionId, String(nextRow), 600);
    }

    // คำนวณอันดับที่ได้และดึงตาราง 10 อันดับแรกจากทุกครั้งที่เล่นใน Google Sheets
    var board = buildLeaderboardData(sheet, { rowNum: nextRow });

    return createOutput({
      status: "ok",
      row: nextRow,
      rank: board.rank,
      totalPlayers: board.totalPlayers,
      top10: board.top10,
      message: "บันทึกผลการเล่นลง Google Sheets สำเร็จ"
    });
  } catch (err) {
    return createOutput({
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
 * อ่านคะแนนทุกครั้งที่เล่นจาก Google Sheets เพื่อจัดอันดับและสร้างตาราง 10 อันดับแรก
 * เกณฑ์เรียงอันดับ: คะแนนรวมสุทธิจากมากไปน้อย -> เวลาเฉลี่ยต่อข้อน้อยกว่าได้อันดับดีกว่า -> เล่นก่อนได้อันดับดีกว่า
 */
function buildLeaderboardData(sheet, matchCriteria) {
  if (!sheet || sheet.getLastRow() <= 1) {
    return { rank: null, totalPlayers: 0, top10: [] };
  }

  var lastRow = sheet.getLastRow();
  var values = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
  var entries = [];

  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var startedAt = row[0] !== null && row[0] !== undefined ? String(row[0]).trim() : "";
    var playerName = row[1] !== null && row[1] !== undefined ? String(row[1]).trim() : "";
    var rawScore = row[2];
    var rawAnswered = row[3];
    var rawAvgTime = row[4];

    // ข้ามแถวว่างทั้งหมด
    if (!startedAt && !playerName && (rawScore === "" || rawScore === null)) {
      continue;
    }

    entries.push({
      rowNum: i + 2,
      startedAt: startedAt,
      playerName: playerName || "ไม่ระบุชื่อ",
      finalScore: Number(rawScore) || 0,
      answeredTotal: Number(rawAnswered) || 0,
      avgTimeSec: Number(rawAvgTime) || 0
    });
  }

  // เรียงจากคะแนนมากไปน้อย (ถ้าคะแนนเท่ากัน คนที่ใช้เวลาเฉลี่ยน้อยกว่าได้อันดับดีกว่า)
  entries.sort(function (a, b) {
    if (b.finalScore !== a.finalScore) {
      return b.finalScore - a.finalScore;
    }
    if (a.avgTimeSec !== b.avgTimeSec) {
      return a.avgTimeSec - b.avgTimeSec;
    }
    return a.rowNum - b.rowNum;
  });

  // หาแถวที่ตรงกับรอบการเล่นปัจจุบัน
  var targetRowNum = matchCriteria && matchCriteria.rowNum ? Number(matchCriteria.rowNum) : 0;
  if (!targetRowNum && matchCriteria && matchCriteria.playerName) {
    // กรณีค้นหาจาก startedAt + playerName + finalScore (ใช้ตอน fallback GET/JSONP)
    for (var k = entries.length - 1; k >= 0; k--) {
      var cand = entries[k];
      var nameOk = cand.playerName === String(matchCriteria.playerName).trim();
      var startOk = !matchCriteria.startedAt || cand.startedAt === String(matchCriteria.startedAt).trim();
      var scoreOk =
        matchCriteria.finalScore === null ||
        matchCriteria.finalScore === undefined ||
        Math.round(cand.finalScore) === Math.round(Number(matchCriteria.finalScore));
      if (nameOk && startOk && scoreOk) {
        targetRowNum = cand.rowNum;
        break;
      }
    }
  }

  var currentRank = null;
  var top10 = [];

  for (var idx = 0; idx < entries.length; idx++) {
    var entry = entries[idx];
    var rankNum = idx + 1;
    var isCurrent = targetRowNum > 0 && entry.rowNum === targetRowNum;

    if (isCurrent) {
      currentRank = rankNum;
    }

    if (idx < 10) {
      top10.push({
        rank: rankNum,
        playerName: entry.playerName,
        finalScore: Math.round(entry.finalScore),
        avgTimeSec: Number(entry.avgTimeSec.toFixed(2)),
        isCurrent: isCurrent
      });
    }
  }

  return {
    rank: currentRank,
    totalPlayers: entries.length,
    top10: top10
  };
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

function createOutput(obj, callbackName) {
  var jsonStr = JSON.stringify(obj);
  if (callbackName && /^[a-zA-Z0-9_$]+$/.test(callbackName)) {
    return ContentService
      .createTextOutput(callbackName + "(" + jsonStr + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService
    .createTextOutput(jsonStr)
    .setMimeType(ContentService.MimeType.JSON);
}
