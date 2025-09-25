// Config.gs

// --- CÁC HẰNG SỐ HỆ THỐNG ---
const SETTINGS_KEY = "SYSTEM_SETTINGS";
const QUEUE_PROPERTY = "eventsQueue";
const SYSTEM_LOCK_KEY = "systemLock"; // MỚI
const BATCH_SIZE = 50;
const VALID_STATUSES = [0, 4, 5, 10];

const DEFAULT_CALENDAR_NAME = "Lịch Học LHU [Tự động]";

// --- CÁC TÊN HÀM ĐIỀU KHIỂN TRIGGER ---
const CYCLICAL_SYNC_HANDLER = "runCyclicalSync";
const QUEUE_TRIGGER_HANDLER = "processQueue";

const DEFAULT_PAGE_SIZE = 100;
const DEFAULT_QUEUE_DELAY_MINUTES = 2;
const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_RETRY_DELAY_SECONDS = 10;

// --- URL API (ít thay đổi) ---
const API_URL = "https://tapi.lhu.edu.vn/calen/auth/XemLich_LichSinhVien";
