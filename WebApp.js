// ++ ADDED: Toàn bộ file được định dạng lại cho nhất quán.

/**
 * Hiển thị Web App khi người dùng truy cập URL.
 * @param {object} e - Đối tượng sự kiện từ Google.
 * @returns {HtmlOutput} Giao diện người dùng của ứng dụng.
 */
function doGet(e) {
  Logger.log("Truy cập Web App từ người dùng.");
  return HtmlService.createHtmlOutputFromFile("index")
    .setTitle("Bảng Điều Khiển Lịch Học")
    .addMetaTag("viewport", "width=device-width, initial-scale=1.0");
}

/**
 * Lấy trạng thái hiện tại của hệ thống để hiển thị trên Web App.
 * @returns {object} Trạng thái hệ thống.
 */
function getSystemStatus() {
  Logger.log("WebApp: Yêu cầu lấy trạng thái hệ thống.");
  return getSystemStatusInternal();
}

/**
 * Lấy các cài đặt của người dùng.
 * @returns {object} Đối tượng cài đặt.
 */
function getSettings() {
  Logger.log("WebApp: Yêu cầu lấy cài đặt.");
  return getUserSettings();
}

/**
 * Lưu các thông tin cài đặt do người dùng nhập.
 * @param {object} settingsObject - Đối tượng chứa thông tin cài đặt.
 * @returns {string} Thông báo thành công.
 */
function saveSettings(settingsObject) {
  if (isSystemLocked()) {
    throw new Error("Hệ thống đang bận, không thể lưu cài đặt. Vui lòng thử lại sau.");
  }
  Logger.log(`WebApp: Yêu cầu lưu cài đặt: ${JSON.stringify(settingsObject)}`);
  return saveUserSettings(settingsObject);
}

/**
 * Bật hoặc tắt trigger tự động hàng ngày.
 * @param {boolean} activate - True để bật, false để tắt.
 * @returns {string} Thông báo thành công.
 */
function toggleTriggers(activate) {
  if (isSystemLocked()) {
    throw new Error("Hệ thống đang bận, không thể thay đổi trigger. Vui lòng thử lại sau.");
  }
  Logger.log(`WebApp: Yêu cầu bật/tắt trigger. Kích hoạt = ${activate}`);
  return toggleDailyTrigger(activate);
}

/**
 * Kích hoạt quá trình đồng bộ theo chu kỳ (cyclical).
 * @returns {string} Thông báo xác nhận.
 */
function runCyclicalSync() {
  Logger.log("WebApp: Yêu cầu chạy Đồng bộ Chu kỳ.");
  if (isSystemLocked()) {
    throw new Error("Một chu trình đồng bộ khác đang chạy. Vui lòng chờ.");
  }
  startSyncProcess("cyclical");
  return "Đã gửi yêu cầu 'Cập nhật Nhanh'.";
}

/**
 * Kích hoạt quá trình đồng bộ toàn bộ (full sync).
 * @returns {string} Thông báo xác nhận.
 */
function runFullSync() {
  Logger.log("WebApp: Yêu cầu chạy Đồng bộ Toàn bộ.");
  if (isSystemLocked()) {
    throw new Error("Một chu trình đồng bộ khác đang chạy. Vui lòng chờ.");
  }
  const settings = getUserSettings();
  if (!settings.syncStartDate) {
    Logger.log("WebApp: Lỗi - Chưa cài đặt ngày bắt đầu cho Full Sync.");
    throw new Error("Vui lòng vào 'Cài đặt' và chọn 'Ngày bắt đầu đồng bộ' trước.");
  }
  startSyncProcess("full");
  return "Đã gửi yêu cầu 'Đồng bộ Toàn bộ'.";
}

/**
 * Dừng khẩn cấp mọi hoạt động, xóa trigger, hàng đợi và mở khóa hệ thống.
 * @returns {string} Thông báo xác nhận.
 */
function forceResetSystem() {
  Logger.log("WebApp: !!! YÊU CẦU RESET KHẨN CẤP !!!");
  // 1. Dọn dẹp trigger
  deleteDailyTrigger();
  deleteQueueTrigger();
  Logger.log("WebApp: Đã xóa tất cả trigger.");
  // 2. Xóa hàng đợi
  PropertiesService.getUserProperties().deleteProperty(QUEUE_PROPERTY);
  Logger.log("WebApp: Đã xóa hàng đợi (nếu có).");
  // 3. Mở khóa hệ thống
  setSystemLock(false);
  return "Đã thực hiện reset khẩn cấp. Hệ thống đã được dừng và mở khóa.";
}