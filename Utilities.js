// Utilities.gs

// --- CÁC HÀM QUẢN LÝ KHÓA HỆ THỐNG (MỚI) ---
/**
 * Kiểm tra xem hệ thống có đang bị khóa không.
 * @returns {boolean} True nếu đang khóa, false nếu không.
 */
function isSystemLocked() {
  return (
    PropertiesService.getUserProperties().getProperty(SYSTEM_LOCK_KEY) ===
    "true"
  );
}

/**
 * Đặt trạng thái khóa cho hệ thống.
 * @param {boolean} locked - True để khóa, false để mở khóa.
 */
function setSystemLock(locked) {
  if (locked) {
    Logger.log("Utilities: 🔐 HỆ THỐNG ĐÃ ĐƯỢC KHÓA.");
    PropertiesService.getUserProperties().setProperty(SYSTEM_LOCK_KEY, "true");
  } else {
    Logger.log("Utilities: 🔓 HỆ THỐNG ĐÃ ĐƯỢC MỞ KHÓA.");
    PropertiesService.getUserProperties().deleteProperty(SYSTEM_LOCK_KEY);
  }
}

/**
 * Hàm "cổng gác" để lấy đối tượng Calendar với logic tự phục hồi.
 * Sẽ tự động tạo Calendar mới nếu ID đã lưu bị lỗi hoặc không tồn tại.
 * @returns {GoogleAppsScript.Calendar.Calendar | null} Đối tượng Calendar hoặc null nếu có lỗi.
 */
function getCalendar() {
  Logger.log("Utilities: Đang lấy đối tượng Calendar...");
  const settings = getUserSettings();
  const calendarId = settings.calendarId;

  if (!calendarId) {
    Logger.log(
      "Utilities: Không có Calendar ID trong cài đặt. Cần người dùng cài đặt hoặc hệ thống tự tạo.",
    );
    // Logic tự tạo sẽ nằm trong saveUserSettings, nên ở đây ta trả về null để báo hiệu cần cài đặt.
    // Hoặc có thể kích hoạt tạo mới ngay tại đây nếu muốn. Để an toàn, ta sẽ dựa vào luồng saveSettings.
    return null;
  }

  try {
    const calendar = CalendarApp.getCalendarById(calendarId);
    calendar.getName(); // Thử một hành động đơn giản để xác thực quyền truy cập
    Logger.log(`Utilities: Đã tìm thấy Calendar hợp lệ với ID: ${calendarId}`);
    return calendar;
  } catch (e) {
    Logger.log(
      `Utilities: Lỗi khi truy cập Calendar ID ${calendarId}. Lỗi: ${e.message}. Kích hoạt logic tự phục hồi.`,
    );

    try {
      // Tự động tạo calendar mới
      const newCalendarName = `${DEFAULT_CALENDAR_NAME} (${settings.studentId})`;
      const newCalendar = CalendarApp.createCalendar(newCalendarName);
      const newCalendarId = newCalendar.getId();
      Logger.log(
        `Utilities: Đã tự động tạo Calendar mới với ID: ${newCalendarId}`,
      );

      // Cập nhật lại cài đặt với ID mới
      settings.calendarId = newCalendarId;
      saveUserSettings(settings);
      Logger.log("Utilities: Đã cập nhật cài đặt với Calendar ID mới.");

      return newCalendar;
    } catch (creationError) {
      Logger.log(
        `Utilities: LỖI NGHIÊM TRỌNG - Không thể tạo Calendar mới. Lỗi: ${creationError.message}`,
      );
      return null;
    }
  }
}

// =====================================================================================
// CÁC HÀM TIỆN ÍCH KHÁC (giữ nguyên nhưng đảm bảo đầy đủ)
// =====================================================================================

function getUserSettings() {
  const settingsJson =
    PropertiesService.getUserProperties().getProperty(SETTINGS_KEY);
  if (settingsJson) {
    return JSON.parse(settingsJson);
  }
  return {
    studentId: "",
    calendarId: "",
    email: "",
    pageSize: PAGE_SIZE,
    syncStartDate: "",
  };
}

function saveUserSettings(settingsObject) {
  if (!settingsObject.studentId || !settingsObject.email) {
    throw new Error("Mã số sinh viên và Email là bắt buộc.");
  }
  try {
    const userProperties = PropertiesService.getUserProperties();
    const currentSettings = getUserSettings();
    let finalSettings = settingsObject;

    if (!finalSettings.calendarId) {
      if (currentSettings.calendarId) {
        finalSettings.calendarId = currentSettings.calendarId;
      } else {
        Logger.log("Không có Calendar ID, đang tạo lịch mới...");
        const newCalendar = CalendarApp.createCalendar(
          `${DEFAULT_CALENDAR_NAME} (${finalSettings.studentId})`,
        );
        finalSettings.calendarId = newCalendar.getId();
        Logger.log(
          `Đã tạo và lưu Calendar ID mới: ${finalSettings.calendarId}`,
        );
      }
    }
    finalSettings.pageSize = parseInt(finalSettings.pageSize, 10) || PAGE_SIZE;
    userProperties.setProperty(SETTINGS_KEY, JSON.stringify(finalSettings));
    return "Đã lưu cài đặt thành công!";
  } catch (e) {
    Logger.log("Lỗi khi lưu cài đặt: " + e.toString());
    throw new Error("Không thể lưu cài đặt. Chi tiết: " + e.message);
  }
}

function toggleDailyTrigger(activate) {
  deleteDailyTrigger();
  if (activate) {
    ScriptApp.newTrigger(CYCLICAL_SYNC_HANDLER)
      .timeBased()
      .everyDays(1)
      .atHour(1)
      .create();
    return "Đã kích hoạt hệ thống tự động.";
  }
  return "Đã tạm dừng hệ thống tự động.";
}

function checkDailyTriggerExists() {
  const allTriggers = ScriptApp.getProjectTriggers();
  for (const trigger of allTriggers) {
    if (trigger.getHandlerFunction() === CYCLICAL_SYNC_HANDLER) {
      return true;
    }
  }
  return false;
}

function deleteDailyTrigger() {
  const allTriggers = ScriptApp.getProjectTriggers();
  for (const trigger of allTriggers) {
    if (trigger.getHandlerFunction() === CYCLICAL_SYNC_HANDLER) {
      ScriptApp.deleteTrigger(trigger);
    }
  }
}

function deleteQueueTrigger() {
  const allTriggers = ScriptApp.getProjectTriggers();
  for (const trigger of allTriggers) {
    if (trigger.getHandlerFunction() === QUEUE_TRIGGER_HANDLER) {
      ScriptApp.deleteTrigger(trigger);
    }
  }
}

function getSystemStatusInternal() {
  const settings = getUserSettings();
  if (!settings.studentId || !settings.calendarId) {
    return {
      isConfigured: false,
      isActive: false,
      lastSync: "Chưa cấu hình",
      isLocked: false,
    };
  }
  const triggerExists = checkDailyTriggerExists();
  const lastSyncTimestamp =
    PropertiesService.getUserProperties().getProperty("lastSyncTimestamp");
  let lastSyncText = "Chưa đồng bộ lần nào";
  if (lastSyncTimestamp) {
    lastSyncText = new Date(parseInt(lastSyncTimestamp)).toLocaleString(
      "vi-VN",
    );
  }
  return {
    isConfigured: true,
    isActive: triggerExists,
    lastSync: lastSyncText,
    isLocked: isSystemLocked(),
  };
}
