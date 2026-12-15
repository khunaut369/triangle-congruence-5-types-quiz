/**
 * ============================================================================
 * ไฟล์ตั้งค่าเกมตอบคำถาม: ความเท่ากันทุกประการของรูปสามเหลี่ยม ด้วยความสัมพันธ์ 5 แบบ
 * (ผู้สร้างสามารถแก้ไขจำนวนข้อ รูปภาพ ตัวเลือก เฉลย เป้าหมาย เวลา และการเชื่อมต่อ Google Sheets ได้ที่ไฟล์นี้)
 * ============================================================================
 */

window.GAME_CONFIG = {
  // ชื่อเกมที่แสดงบนหน้าเว็บ
  gameTitle: "ความเท่ากันทุกประการของรูปสามเหลี่ยม ด้วยความสัมพันธ์ 5 แบบ",

  // ข้อความคำถามประจำทุกข้อ
  questionPrompt: "รูปสามเหลี่ยมสองรูปดังกล่าวเท่ากันทุกประการด้วยความสัมพันธ์แบบใด",

  // จำนวนข้อที่ผู้เล่นต้อง "ตอบให้ถูก" จึงจะจบเกม (ผู้สร้างกำหนดเองได้)
  // หมายเหตุ: สามารถตั้งให้มากกว่าหรือน้อยกว่าจำนวนข้อในคลัง questions ได้
  targetCorrectCount: 15,

  // เวลาจำกัดต่อข้อ (วินาที) — ผู้สร้างกำหนดเองได้เท่านั้น
  timeLimit: 15,

  // ==================== การเชื่อมต่อ Google Sheets ออนไลน์ ====================
  // วิธีตั้งค่าดูได้ในไฟล์ README_วิธีใช้งาน.txt (ใช้โค้ดจากไฟล์ google-apps-script.gs)
  // เมื่อนำ Web App URL มาวางใน webAppUrl แล้ว ระบบจะส่งผลหลังจบเกมให้อัตโนมัติทันที
  googleSheets: {
    // ตั้งเป็น true เพื่อเปิดใช้งาน (หากเว้น webAppUrl ว่างไว้ ระบบจะเล่นแบบออฟไลน์ตามปกติ)
    enabled: true,

    // วาง URL ที่ได้จากการ Deploy Google Apps Script Web App ตรงนี้
    // ตัวอย่าง: "https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxxxxxx/exec"
    webAppUrl: "https://script.google.com/macros/s/AKfycbx-qmVLsw05tFDf8wsCXnfWbA_bG9G1HSNuK4HRDbmuBbNv0AtwtfDnDN8-XZbJyxm5/exec",

    // ชื่อแท็บ (Sheet) ใน Google Sheets ที่ต้องการบันทึกข้อมูล (หากยังไม่มี สคริปต์จะสร้างให้อัตโนมัติ)
    sheetName: "ผลการเล่น"
  },

  // คลังคำถาม (ผู้สร้างสามารถเพิ่ม/ลบ/แก้ไขจำนวนข้อได้ตามต้องการ)
  // คำแนะนำการแนบรูปภาพ:
  //   1. นำรูปคำถามไปวางในโฟลเดอร์ images/questions/ เช่น q1.png, q2.jpg
  //   2. นำรูปอธิบายเฉลยไปวางในโฟลเดอร์ images/explanations/ เช่น e1.png, e2.jpg
  //   3. ระบุชื่อไฟล์ให้ตรงกันใน questionImage และ explanationImage ด้านล่าง
  //   4. กำหนดข้อความตัวเลือกทั้ง 5 ข้อใน choices และระบุหมายเลขข้อที่ถูกต้องใน correctChoice (เลข 1 ถึง 5)
  questions: [
    {
      id: 1,
      questionImage: "images/questions/q-01.jpg",
      explanationImage: "images/explanations/e-01.jpg",
      choices: [
        "ด้าน-มุม-ด้าน (ด.ม.ด.)",
        "มุม-ด้าน-มุม (ม.ด.ม.)",
        "ด้าน-ด้าน-ด้าน (ด.ด.ด.)",
        "มุม-มุม-ด้าน (ม.ม.ด.)",
        "ฉาก-ด้าน-ด้าน (ฉ.ด.ด.)"
      ],
      correctChoice: 3
    },
    {
      id: 2,
      questionImage: "images/questions/q-02.jpg",
      explanationImage: "images/explanations/e-02.jpg",
      choices: [
        "ด้าน-มุม-ด้าน (ด.ม.ด.)",
        "มุม-ด้าน-มุม (ม.ด.ม.)",
        "ด้าน-ด้าน-ด้าน (ด.ด.ด.)",
        "มุม-มุม-ด้าน (ม.ม.ด.)",
        "ฉาก-ด้าน-ด้าน (ฉ.ด.ด.)"
      ],
      correctChoice: 3
    },
    {
      id: 3,
      questionImage: "images/questions/q-03.jpg",
      explanationImage: "images/explanations/e-03.jpg",
      choices: [
        "ด้าน-มุม-ด้าน (ด.ม.ด.)",
        "มุม-ด้าน-มุม (ม.ด.ม.)",
        "ด้าน-ด้าน-ด้าน (ด.ด.ด.)",
        "มุม-มุม-ด้าน (ม.ม.ด.)",
        "ฉาก-ด้าน-ด้าน (ฉ.ด.ด.)"
      ],
      correctChoice: 3
    },
    {
      id: 4,
      questionImage: "images/questions/q-04.jpg",
      explanationImage: "images/explanations/e-04.jpg",
      choices: [
        "ด้าน-มุม-ด้าน (ด.ม.ด.)",
        "มุม-ด้าน-มุม (ม.ด.ม.)",
        "ด้าน-ด้าน-ด้าน (ด.ด.ด.)",
        "มุม-มุม-ด้าน (ม.ม.ด.)",
        "ฉาก-ด้าน-ด้าน (ฉ.ด.ด.)"
      ],
      correctChoice: 3
    },
    {
      id: 5,
      questionImage: "images/questions/q-05.jpg",
      explanationImage: "images/explanations/e-05.jpg",
      choices: [
        "ด้าน-มุม-ด้าน (ด.ม.ด.)",
        "มุม-ด้าน-มุม (ม.ด.ม.)",
        "ด้าน-ด้าน-ด้าน (ด.ด.ด.)",
        "มุม-มุม-ด้าน (ม.ม.ด.)",
        "ฉาก-ด้าน-ด้าน (ฉ.ด.ด.)"
      ],
      correctChoice: 3
    },
    {
      id: 6,
      questionImage: "images/questions/q-06.jpg",
      explanationImage: "images/explanations/e-06.jpg",
      choices: [
        "ด้าน-มุม-ด้าน (ด.ม.ด.)",
        "มุม-ด้าน-มุม (ม.ด.ม.)",
        "ด้าน-ด้าน-ด้าน (ด.ด.ด.)",
        "มุม-มุม-ด้าน (ม.ม.ด.)",
        "ฉาก-ด้าน-ด้าน (ฉ.ด.ด.)"
      ],
      correctChoice: 1
    },
    {
      id: 7,
      questionImage: "images/questions/q-07.jpg",
      explanationImage: "images/explanations/e-07.jpg",
      choices: [
        "ด้าน-มุม-ด้าน (ด.ม.ด.)",
        "มุม-ด้าน-มุม (ม.ด.ม.)",
        "ด้าน-ด้าน-ด้าน (ด.ด.ด.)",
        "มุม-มุม-ด้าน (ม.ม.ด.)",
        "ฉาก-ด้าน-ด้าน (ฉ.ด.ด.)"
      ],
      correctChoice: 1
    },
    {
      id: 8,
      questionImage: "images/questions/q-08.jpg",
      explanationImage: "images/explanations/e-08.jpg",
      choices: [
        "ด้าน-มุม-ด้าน (ด.ม.ด.)",
        "มุม-ด้าน-มุม (ม.ด.ม.)",
        "ด้าน-ด้าน-ด้าน (ด.ด.ด.)",
        "มุม-มุม-ด้าน (ม.ม.ด.)",
        "ฉาก-ด้าน-ด้าน (ฉ.ด.ด.)"
      ],
      correctChoice: 1
    },
    {
      id: 9,
      questionImage: "images/questions/q-09.jpg",
      explanationImage: "images/explanations/e-09.jpg",
      choices: [
        "ด้าน-มุม-ด้าน (ด.ม.ด.)",
        "มุม-ด้าน-มุม (ม.ด.ม.)",
        "ด้าน-ด้าน-ด้าน (ด.ด.ด.)",
        "มุม-มุม-ด้าน (ม.ม.ด.)",
        "ฉาก-ด้าน-ด้าน (ฉ.ด.ด.)"
      ],
      correctChoice: 2
    },
    {
      id: 10,
      questionImage: "images/questions/q-10.jpg",
      explanationImage: "images/explanations/e-10.jpg",
      choices: [
        "ด้าน-มุม-ด้าน (ด.ม.ด.)",
        "มุม-ด้าน-มุม (ม.ด.ม.)",
        "ด้าน-ด้าน-ด้าน (ด.ด.ด.)",
        "มุม-มุม-ด้าน (ม.ม.ด.)",
        "ฉาก-ด้าน-ด้าน (ฉ.ด.ด.)"
      ],
      correctChoice: 2
    },
    {
      id: 11,
      questionImage: "images/questions/q-11.jpg",
      explanationImage: "images/explanations/e-11.jpg",
      choices: [
        "ด้าน-มุม-ด้าน (ด.ม.ด.)",
        "มุม-ด้าน-มุม (ม.ด.ม.)",
        "ด้าน-ด้าน-ด้าน (ด.ด.ด.)",
        "มุม-มุม-ด้าน (ม.ม.ด.)",
        "ฉาก-ด้าน-ด้าน (ฉ.ด.ด.)"
      ],
      correctChoice: 2
    },
    {
      id: 12,
      questionImage: "images/questions/q-12.jpg",
      explanationImage: "images/explanations/e-12.jpg",
      choices: [
        "ด้าน-มุม-ด้าน (ด.ม.ด.)",
        "มุม-ด้าน-มุม (ม.ด.ม.)",
        "ด้าน-ด้าน-ด้าน (ด.ด.ด.)",
        "มุม-มุม-ด้าน (ม.ม.ด.)",
        "ฉาก-ด้าน-ด้าน (ฉ.ด.ด.)"
      ],
      correctChoice: 4
    },
    {
      id: 13,
      questionImage: "images/questions/q-13.jpg",
      explanationImage: "images/explanations/e-13.jpg",
      choices: [
        "ด้าน-มุม-ด้าน (ด.ม.ด.)",
        "มุม-ด้าน-มุม (ม.ด.ม.)",
        "ด้าน-ด้าน-ด้าน (ด.ด.ด.)",
        "มุม-มุม-ด้าน (ม.ม.ด.)",
        "ฉาก-ด้าน-ด้าน (ฉ.ด.ด.)"
      ],
      correctChoice: 4
    },
    {
      id: 14,
      questionImage: "images/questions/q-14.jpg",
      explanationImage: "images/explanations/e-14.jpg",
      choices: [
        "ด้าน-มุม-ด้าน (ด.ม.ด.)",
        "มุม-ด้าน-มุม (ม.ด.ม.)",
        "ด้าน-ด้าน-ด้าน (ด.ด.ด.)",
        "มุม-มุม-ด้าน (ม.ม.ด.)",
        "ฉาก-ด้าน-ด้าน (ฉ.ด.ด.)"
      ],
      correctChoice: 5
    },
    {
      id: 15,
      questionImage: "images/questions/q-15.jpg",
      explanationImage: "images/explanations/e-15.jpg",
      choices: [
        "ด้าน-มุม-ด้าน (ด.ม.ด.)",
        "มุม-ด้าน-มุม (ม.ด.ม.)",
        "ด้าน-ด้าน-ด้าน (ด.ด.ด.)",
        "มุม-มุม-ด้าน (ม.ม.ด.)",
        "ฉาก-ด้าน-ด้าน (ฉ.ด.ด.)"
      ],
      correctChoice: 5
    }
  ]
};
