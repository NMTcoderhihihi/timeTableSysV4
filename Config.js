// Config.gs

// --- CÁC HẰNG SỐ HỆ THỐNG ---
const SETTINGS_KEY = "SYSTEM_SETTINGS";
const QUEUE_PROPERTY = "eventsQueue";
const SYSTEM_LOCK_KEY = "systemLock"; // MỚI
const BATCH_SIZE = 50;
const VALID_STATUSES = [0, 4, 5, 10];
const PAGE_SIZE = 100;
const DEFAULT_CALENDAR_NAME = "Lịch Học LHU [Tự động]";

// --- CÁC TÊN HÀM ĐIỀU KHIỂN TRIGGER ---
const CYCLICAL_SYNC_HANDLER = "runCyclicalSync";
const QUEUE_TRIGGER_HANDLER = "processQueue";

// --- URL API (ít thay đổi) ---
const API_URL = "https://tapi.lhu.edu.vn/calen/auth/XemLich_LichSinhVien";
